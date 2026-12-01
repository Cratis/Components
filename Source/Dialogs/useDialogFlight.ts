// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useDialogContext, type DialogResult } from '@cratis/arc.react/dialogs';
import { createContext, useMemo, useRef } from 'react';

/** What reserves a dialog: committing it (confirm or submit) or dismissing it (cancel or close). */
export type DialogFlightKind = 'commit' | 'dismissal';

/**
 * The shared in-flight state of one dialog. A commit and a dismissal exclude each other for as long
 * as either is being decided, and whatever was started for an opening that has since ended neither
 * closes nor reports.
 */
export interface DialogFlight {
    /**
     * Reserves the dialog for a commit or a dismissal.
     * @param kind What the dialog is reserved for.
     * @returns A function giving the reservation back, or `undefined` while the opposite kind holds the dialog.
     */
    begin(kind: DialogFlightKind): (() => void) | undefined;

    /**
     * Whether the opening this dialog was rendered for is still waiting for a result.
     * @returns False once the host has ended that opening; true when the host does not identify openings.
     */
    isCurrent(): boolean;

    /**
     * Closes through the dialog host, unless the opening has already ended.
     * @param result The result to close with.
     */
    close(result: DialogResult): void;
}

/**
 * Lets a wrapper that submits through a dialog share its in-flight state with the dialog it renders.
 * A dialog clears it for its own content, so a dialog nested in the body is never reserved by its parent.
 */
export const DialogFlightContext = createContext<DialogFlight | undefined>(undefined);

const useHostedDialogContext = () => {
    try {
        return useDialogContext();
    } catch {
        return undefined;
    }
};

type Reservations = Record<DialogFlightKind, number>;

const reserve = (held: Reservations, kind: DialogFlightKind) => {
    if (held[kind === 'commit' ? 'dismissal' : 'commit'] > 0) return undefined;
    held[kind]++;
    let released = false;
    return () => {
        if (released) return;
        released = true;
        held[kind]--;
    };
};

/**
 * Creates the in-flight state of one dialog instance. The Arc dialog host mounts a fresh instance for
 * every opening and binds `closeDialog` to it, so an instance and its reservations belong to one opening.
 * @returns The in-flight state of the dialog.
 */
export const useDialogFlight = (): DialogFlight => {
    const context = useHostedDialogContext();
    const held = useRef<Reservations>({ commit: 0, dismissal: 0 });

    return useMemo<DialogFlight>(() => {
        const isCurrent = () => context?.opening?.isOpen !== false;
        return {
            begin: (kind) => reserve(held.current, kind),
            isCurrent,
            close: (result) => {
                if (isCurrent()) context?.closeDialog?.(result);
            },
        };
    }, [context]);
};
