// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ICommandResult } from '@cratis/arc/commands';
import { applyBeforeExecute, type BeforeExecuteCallback } from './applyBeforeExecute';
import { reportConfirmationError, type ConfirmBeforeExecute } from './confirmBeforeExecute';
import { commandValuesUnchanged, snapshotCommandValues } from './commandValuesUnchanged';
import { useSubmissionFlight } from './useSubmissionFlight';

/** Approval only counts while mounted, when it is exactly `true` and the approved values are unchanged. */
const approvalHolds = (mounted: boolean, approved: boolean, command: object, approvedValues: Record<string, string>) =>
    mounted && approved === true && commandValuesUnchanged(command, approvedValues);

const executeCommand = <TResponse>(command: object) =>
    // SAFETY: Arc command instances expose execute at runtime; the wrapper's public type omits it.
    (command as unknown as {
        execute: () => Promise<ICommandResult<TResponse>>;
    }).execute();

/** Owns one submission from transform through execution, releasing busy before result callbacks. */
export const useCommandExecution = <TCommand extends object, TResponse>(
    commandInstance: TCommand,
    setCommandValues: (values: TCommand) => void,
    onBeforeExecute?: BeforeExecuteCallback<TCommand>,
    confirmBeforeExecute?: ConfirmBeforeExecute<TCommand>,
    onException?: (messages: string[], stackTrace: string) => void | Promise<void>,
) => {
    const submission = useSubmissionFlight();

    const run = async (): Promise<ICommandResult<TResponse> | undefined> => {
        if (!submission.begin(confirmBeforeExecute !== undefined)) return undefined;
        let confirmationError: { error: unknown } | undefined;
        let result: ICommandResult<TResponse> | undefined;
        try {
            let values = commandInstance;
            if (onBeforeExecute) {
                const applied = applyBeforeExecute(onBeforeExecute, commandInstance);
                values = applied instanceof Promise ? await applied : applied;
                setCommandValues(values);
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

    return { run, isSubmitting: submission.isSubmitting, isMounted: submission.isMounted };
};
