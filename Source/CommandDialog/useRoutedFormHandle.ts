// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useImperativeHandle, useLayoutEffect, useRef, type Ref, type RefObject } from 'react';
import type { ICommandResult } from '@cratis/arc/commands';
import type { CommandFormHandle } from '@cratis/arc.react/commands';

/**
 * Publishes the caller's `formRef` with `execute` routed through the dialog's own submission - the
 * transform, the confirmation and the in-flight lock the confirm button uses - instead of the form's
 * independent execution. A call the dialog turns away (a dismissal or a guarded submission is already
 * in flight, the confirmation was declined, or the values changed under a pending transform) rejects,
 * because no command ran and there is no result to resolve with.
 * @param formRef The caller's form handle ref.
 * @param innerRef The ref given to the underlying form, which supplies the live form state.
 * @param submit Runs the dialog submission and resolves its result, or `undefined` when the command did not run.
 * @param isSubmitting Whether the dialog submission is in flight.
 */
export const useRoutedFormHandle = (
    formRef: Ref<CommandFormHandle> | undefined,
    innerRef: RefObject<CommandFormHandle | null> | undefined,
    submit: () => Promise<ICommandResult<unknown> | undefined>,
    isSubmitting: boolean,
) => {
    const latest = useRef({ submit, isSubmitting });
    // Refreshed in the layout phase and declared before the handle, so the handle a parent reads in its
    // own layout effect already reaches this render's submission.
    useLayoutEffect(() => { latest.current = { submit, isSubmitting }; });

    useImperativeHandle(formRef, () => ({
        execute: async () => {
            const result = await latest.current.submit();
            if (result === undefined) {
                throw new Error('The dialog did not run the command: it is already being submitted or dismissed, or the submission was not confirmed.');
            }
            return result;
        },
        get isExecuting() { return latest.current.isSubmitting || (innerRef?.current?.isExecuting ?? false); },
        get isValid() { return innerRef?.current?.isValid ?? false; },
        get isAuthorized() { return innerRef?.current?.isAuthorized ?? true; },
        get validation() { return innerRef?.current?.validation; },
    }), [innerRef]);
};
