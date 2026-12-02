// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useImperativeHandle, useLayoutEffect, useRef, type Ref, type RefObject } from 'react';
import { CommandResult, type ICommandResult } from '@cratis/arc/commands';
import { ValidationResult, ValidationResultSeverity } from '@cratis/arc/validation';
import type { CommandFormHandle } from '@cratis/arc.react/commands';

/** What the dialog supplies to the routed form handle. Every member is read from the latest render. */
export interface RoutedSubmission<TResponse> {
    /** Runs the dialog submission and resolves its result, or `undefined` when the command did not run. */
    submit: () => Promise<ICommandResult<TResponse> | undefined>;

    /** Whether the dialog submission is in flight, as rendered. */
    isSubmitting: boolean;

    /** Whether a submission is running right now, guarded or not, before any render reflects it. */
    isRunning: () => boolean;

    /** The form's custom field errors; an empty message is no error. */
    customFieldErrors?: Record<string, string>;

    /**
     * The form's own custom field error check. It reads the errors live, so it sees one set in the same
     * event, publishes the failure as the form's result and reports it to the form's callbacks. Absent
     * from older Arc versions, where the rendered `customFieldErrors` stand in.
     */
    validateCustomFieldErrors?: () => ICommandResult<unknown> | undefined;

    /** Publishes a successful result to the form, as the form's own handle does. */
    publishResult: (result: ICommandResult<TResponse>) => void;

    onFailed?: (result: ICommandResult<TResponse>) => unknown;
    onValidationFailure?: (validationResults: ICommandResult<TResponse>['validationResults']) => unknown;
}

/** The result of a call the dialog turned away: nothing ran, and nothing was wrong with the command. */
const notRun = <TResponse>() => new CommandResult<TResponse>({
    correlationId: '00000000-0000-0000-0000-000000000000',
    isSuccess: false,
    isAuthorized: true,
    isValid: true,
    hasExceptions: false,
    validationResults: [],
    exceptionMessages: [],
    exceptionStackTrace: '',
    authorizationFailureReason: '',
    response: null,
}, Object, false);

/** The validation failure the form's own handle reports while custom field errors are set. */
const customFieldErrorFailure = <TResponse>(errors: Record<string, string> = {}) => {
    const results = Object.entries(errors)
        .filter(([, message]) => !!message)
        .map(([member, message]) => new ValidationResult(ValidationResultSeverity.Error, message, [member], undefined));
    // SAFETY: A local validation failure carries no response, whatever the response type is.
    return results.length > 0 ? CommandResult.validationFailed(results) as unknown as ICommandResult<TResponse> : undefined;
};

/** Refuses the call, as the form's own handle does, while custom field errors are set. */
const refuseCustomFieldErrors = async <TResponse>({ customFieldErrors, validateCustomFieldErrors, onFailed, onValidationFailure }: RoutedSubmission<TResponse>) => {
    // The form's check publishes and reports the failure itself, so the callbacks are not repeated here.
    if (validateCustomFieldErrors) return validateCustomFieldErrors() as ICommandResult<TResponse> | undefined;
    const failure = customFieldErrorFailure<TResponse>(customFieldErrors);
    if (!failure) return undefined;
    await onFailed?.(failure);
    await onValidationFailure?.(failure.validationResults);
    return failure;
};

const executeRouted = async <TResponse>(
    latest: RefObject<RoutedSubmission<TResponse>>,
    executingRef: RefObject<boolean>,
): Promise<ICommandResult<TResponse>> => {
    if (executingRef.current || latest.current.isRunning()) return notRun<TResponse>();
    executingRef.current = true;
    try {
        const failure = await refuseCustomFieldErrors(latest.current);
        if (failure) return failure;
        const result = await latest.current.submit();
        if (result?.isSuccess) latest.current.publishResult(result);
        return result ?? notRun<TResponse>();
    } finally {
        executingRef.current = false;
    }
};

/**
 * Publishes the caller's `formRef` with `execute` routed through the dialog's own submission - the
 * transform, the confirmation and the in-flight lock the confirm button uses - instead of the form's
 * independent execution.
 *
 * `execute` rejects only when the submission itself throws. It resolves a validation failure, having
 * invoked `onFailed` and `onValidationFailure`, while custom field errors are set. The form's own check
 * (Arc 25.7.0 or later) invokes them without awaiting them; the fallback for older Arc awaits them. A call the dialog turns away
 * (another `execute` or a button submission is still running, a dismissal is being decided, the
 * confirmation was declined, or the values changed under a pending transform) resolves a non-success
 * result with no callbacks, exactly as declining through the button reports nothing.
 * @param formRef The caller's form handle ref.
 * @param innerRef The ref given to the underlying form, which supplies the live form state.
 * @param submission The dialog's submission and the form state it is gated on.
 */
export const useRoutedFormHandle = <TResponse>(
    formRef: Ref<CommandFormHandle> | undefined,
    innerRef: RefObject<CommandFormHandle | null> | undefined,
    submission: RoutedSubmission<TResponse>,
) => {
    const latest = useRef(submission);
    // Refreshed in the layout phase and declared before the handle, so the handle a parent reads in its
    // own layout effect already reaches this render's submission.
    useLayoutEffect(() => { latest.current = submission; });
    // Held for the whole routed call, result callbacks included, which the busy state does not cover.
    const executingRef = useRef(false);

    useImperativeHandle(formRef, () => ({
        execute: () => executeRouted(latest, executingRef),
        get isExecuting() { return latest.current.isSubmitting || (innerRef?.current?.isExecuting ?? false); },
        get isValid() { return innerRef?.current?.isValid ?? false; },
        get isAuthorized() { return innerRef?.current?.isAuthorized ?? true; },
        get validation() { return innerRef?.current?.validation; },
    }), [innerRef]);
};
