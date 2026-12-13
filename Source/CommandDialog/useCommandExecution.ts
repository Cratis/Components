// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useLayoutEffect, useRef } from 'react';
import type { ICommandResult } from '@cratis/arc/commands';
import { applyBeforeExecute, type BeforeExecuteCallback } from './applyBeforeExecute';
import { reportConfirmationError, type ConfirmBeforeExecute } from './confirmBeforeExecute';
import { commandValuesUnchanged, createCommandDraft, snapshotCommandValues } from './commandValuesUnchanged';
import { useSubmissionFlight } from './useSubmissionFlight';

/** Approval only counts while mounted, when it is exactly `true` and the approved values are unchanged. */
const approvalHolds = (mounted: boolean, approved: boolean, command: object, approvedValues: Record<string, string>) =>
    mounted && approved === true && commandValuesUnchanged(command, approvedValues);

const executeCommand = <TResponse>(command: object) =>
    // SAFETY: Arc command instances expose execute at runtime; the wrapper's public type omits it.
    (command as unknown as {
        execute: () => Promise<ICommandResult<TResponse>>;
    }).execute();

/** Arc only applies own properties; read transformed values through their accessors before writing. */
const commandValuesForWrite = <TCommand extends object>(command: TCommand, transformed: TCommand): TCommand => {
    const { propertyDescriptors } = command as { propertyDescriptors?: { name: string }[] };
    if (!propertyDescriptors) return transformed;
    const values = transformed as Record<string, unknown>;
    return Object.fromEntries(propertyDescriptors.map(({ name }) => [name, values[name]])) as TCommand;
};

/**
 * Owns one submission from transform through execution, releasing busy before result callbacks.
 *
 * `commandVersion` is the form's revision of the command values. A transform result that arrives
 * after the revision has moved on, or the live values changed, was computed from values the form no longer holds: it is discarded
 * and the submission ends without writing or executing anything.
 */
export const useCommandExecution = <TCommand extends object, TResponse>(
    commandInstance: TCommand,
    setCommandValues: (values: TCommand) => void,
    onBeforeExecute?: BeforeExecuteCallback<TCommand>,
    confirmBeforeExecute?: ConfirmBeforeExecute<TCommand>,
    onException?: (messages: string[], stackTrace: string) => void | Promise<void>,
    commandVersion?: number,
    validateCustomFieldErrors?: () => ICommandResult<unknown> | undefined,
) => {
    const submission = useSubmissionFlight();
    const latestVersion = useRef(commandVersion);
    const latestValidateRef = useRef(validateCustomFieldErrors);
    useLayoutEffect(() => { latestVersion.current = commandVersion; latestValidateRef.current = validateCustomFieldErrors; });
    // Failures the form's own check already published and reported, so the dialog does not repeat that.
    const reportedRef = useRef(new WeakSet<object>());

    const run = async (): Promise<ICommandResult<TResponse> | undefined> => {
        if (!submission.begin(confirmBeforeExecute !== undefined)) return undefined;
        let confirmationError: { error: unknown } | undefined;
        let result: ICommandResult<TResponse> | undefined;
        try {
            let values = commandInstance;
            if (onBeforeExecute) {
                const revision = latestVersion.current;
                const valuesAtStart = snapshotCommandValues(commandInstance);
                // The transform works on a detached draft so it can never write into the live form.
                const applied = applyBeforeExecute(onBeforeExecute, createCommandDraft(commandInstance));
                values = applied instanceof Promise ? await applied : applied;
                // Arc writes a field into the command before it bumps the version, so both are checked.
                if (latestVersion.current !== revision || !commandValuesUnchanged(commandInstance, valuesAtStart)) return undefined;
                setCommandValues(commandValuesForWrite(commandInstance, values));
                // The transform can set custom field errors; the form's check reads them live.
                const failure = latestValidateRef.current?.() as ICommandResult<TResponse> | undefined;
                if (failure) {
                    reportedRef.current.add(failure);
                    result = failure;
                    return result;
                }
            }
            // A declined, stale or failed confirmation stops the submission before execution.
            let confirmed = confirmBeforeExecute === undefined;
            if (confirmBeforeExecute) {
                try {
                    const approvedValues = snapshotCommandValues(commandInstance);
                    const approved = await confirmBeforeExecute(values);
                    confirmed = approvalHolds(submission.isMounted(), approved, commandInstance, approvedValues);
                } catch (error) {
                    confirmationError = { error };
                }
            }
            if (confirmed) result = await executeCommand<TResponse>(commandInstance);
        } finally {
            submission.finish();
        }
        if (confirmationError) await reportConfirmationError(confirmationError.error, onException);
        return result;
    };

    return {
        run,
        isSubmitting: submission.isSubmitting,
        isMounted: submission.isMounted,
        isRunning: submission.isRunning,
        wasReported: (result: ICommandResult<TResponse>) => reportedRef.current.has(result),
    };
};
