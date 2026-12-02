// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { DialogResult } from '@cratis/arc.react/dialogs';
import { useContext } from 'react';
import type { DialogProps } from './Dialog';
import { DialogFlightContext, useDialogFlight, type DialogFlight } from './useDialogFlight';

type CloseHandlers = Pick<DialogProps, 'onClose' | 'onConfirm' | 'onCancel' | 'visible'>;

const isConfirmation = (result: DialogResult) => result === DialogResult.Ok || result === DialogResult.Yes;

/** Runs the host's handler for a result and reports whether the dialog should close. */
const shouldCloseAfter = async (result: DialogResult, { onClose, onConfirm, onCancel }: CloseHandlers) => {
    if (isConfirmation(result) && onConfirm) return (await onConfirm()) === true;
    if (!isConfirmation(result) && onCancel) return (await onCancel()) === true;
    if (onClose) return (await onClose(result)) !== false;
    return true;
};

/**
 * Builds the close handler of a dialog: it runs the host's confirm, cancel or close callback,
 * closes through the Arc dialog context when allowed and reports a refused confirmation.
 *
 * A confirmation and a dismissal exclude each other while either is being decided: the one that
 * arrives second is ignored. A decision that settles after its opening has ended neither closes nor reports.
 * @param handlers The host's close, confirm and cancel callbacks.
 * @param onRefused Invoked when a confirmation was refused and the dialog stays open.
 * @param sharedFlight In-flight state owned by a wrapper submitting through this dialog; defaults to the one it provides, or the dialog's own.
 * @returns A handler that closes the dialog with a result.
 */
export const useDialogClose = (handlers: CloseHandlers, onRefused: () => void, sharedFlight?: DialogFlight) => {
    const inheritedFlight = useContext(DialogFlightContext);
    const ownFlight = useDialogFlight(handlers.visible, (sharedFlight ?? inheritedFlight) !== undefined);
    const flight = sharedFlight ?? inheritedFlight ?? ownFlight;

    return async (result: DialogResult) => {
        const confirming = isConfirmation(result);
        const reservation = flight.begin(confirming ? 'commit' : 'dismissal');
        if (!reservation) return;

        let close: boolean;
        try {
            close = await shouldCloseAfter(result, handlers);
        } finally {
            reservation.release();
        }
        if (!reservation.isCurrent()) return;

        if (close) reservation.close(result);
        else if (confirming) onRefused();
    };
};
