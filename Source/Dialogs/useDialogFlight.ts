// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useDialogContext, type DialogResult } from '@cratis/arc.react/dialogs';
import { createContext, useLayoutEffect, useMemo, useRef } from 'react';

/** What reserves a dialog: committing it (confirm or submit) or dismissing it (cancel or close). */
export type DialogFlightKind = 'commit' | 'dismissal';

/** One held reservation of a dialog: what its holder gives back, and whether its opening is still current. */
export interface DialogReservation {
    /** Gives the reservation back; safe to call more than once. */
    release(): void;

    /**
     * Whether the opening this reservation was taken for is still waiting for a result.
     * @returns False once that opening has ended; true when the host does not identify openings and none was renewed.
     */
    isCurrent(): boolean;

    /**
     * Closes through the dialog host, unless the opening has already ended.
     * @param result The result to close with.
     */
    close(result: DialogResult): void;
}

/**
 * The shared in-flight state of one dialog. A commit and a dismissal exclude each other for as long
 * as either is being decided, and whatever was started for an opening that has since ended neither
 * closes nor reports.
 */
export interface DialogFlight {
    /**
     * Reserves the dialog for a commit or a dismissal.
     * @param kind What the dialog is reserved for.
     * @returns The reservation, or `undefined` while the opposite kind holds the dialog.
     */
    begin(kind: DialogFlightKind): DialogReservation | undefined;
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

/** What one opening holds. A renewed opening leaves the reservations of the earlier one behind. */
class Opening {
    readonly held: Reservations = { commit: 0, dismissal: 0 };
}

const reserve = (opening: Opening, kind: DialogFlightKind, current: () => boolean, close: (result: DialogResult) => void) => {
    const { held } = opening;
    if (held[kind === 'commit' ? 'dismissal' : 'commit'] > 0) return undefined;
    held[kind]++;
    let released = false;
    return {
        release: () => {
            if (released) return;
            released = true;
            held[kind]--;
        },
        isCurrent: current,
        close: (result: DialogResult) => { if (current()) close(result); },
    };
};

/** Which dialog instance most recently took over each dialog close function, so an earlier instance's work reads as stale. */
const ownerOfContext = new WeakMap<object, object>();

/**
 * Creates the in-flight state of one dialog instance.
 *
 * When Arc's `useDialog` supplies an opening token, that token decides whether an opening is current;
 * the Arc dialog host also mounts a fresh instance for every opening. Without one, the dialog renews
 * its own opening whenever it is hidden and shown again or receives a different dialog context (a new
 * request), and an instance that takes over a dialog context ends the opening of the instance before
 * it, so work and reservations from an earlier opening can neither close, report nor block the current
 * one. A dialog that is simply unmounted keeps its opening, so work it started still completes.
 * @param visible Whether the dialog is currently shown.
 * @param shared Whether another in-flight state is used instead of this one, which then leaves the opening to it.
 * @returns The in-flight state of the dialog.
 */
export const useDialogFlight = (visible: boolean | undefined = true, shared = false): DialogFlight => {
    const context = useHostedDialogContext();
    const opening = useRef<Opening>(undefined as unknown as Opening);
    opening.current ??= new Opening();
    const instance = useRef<object>({});
    const mounted = useRef(false);
    const tracksOpenings = context?.opening === undefined && !shared;
    // A request and its close function identify a dialog context; the context object itself can be rebuilt on every render.
    const request = context?.request;
    const closeDialog = context?.closeDialog;

    useLayoutEffect(() => {
        if (!tracksOpenings) return;
        if (mounted.current) opening.current = new Opening();
        mounted.current = true;
        if (closeDialog) ownerOfContext.set(closeDialog, instance.current);
    }, [request, closeDialog, visible, tracksOpenings]);

    return useMemo<DialogFlight>(() => ({
        begin: (kind) => {
            const taken = opening.current;
            const current = () => {
                if (context?.opening !== undefined) return context.opening.isOpen !== false;
                return opening.current === taken && (!closeDialog || ownerOfContext.get(closeDialog) === instance.current);
            };
            return reserve(taken, kind, current, (result) => context?.closeDialog?.(result));
        },
    }), [context, closeDialog]);
};
