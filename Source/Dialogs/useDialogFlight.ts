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

    /**
     * Captures the opening that is current now, without reserving anything.
     * @returns A check that is false once that opening has ended.
     */
    snapshot(): () => boolean;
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

/**
 * What survives a dialog being unmounted while hidden: the current opening, how many instances are
 * shown, and whether the dialog was seen hidden since its opening began.
 */
class OpeningTracker {
    opening = new Opening();
    shown = 0;
    sawHidden = false;
}

/** Trackers by the host's close function, so a hidden dialog that is remounted and shown again continues its opening history. */
const trackers = new WeakMap<object, OpeningTracker>();

/**
 * Creates the in-flight state of one dialog instance.
 *
 * When Arc's `useDialog` supplies an opening token, that token decides whether an opening is current;
 * the Arc dialog host also mounts a fresh instance for every opening. Without one, the dialog renews
 * its own opening when it is shown again after having been hidden or unmounted, so work and reservations
 * from the earlier opening can neither close, report nor block the current one. Rebuilding the dialog
 * context, remounting a dialog within one commit while it stays shown, unmounting it without reopening,
 * or showing another dialog under the same context does not end an opening.
 * @param visible Whether the dialog is currently shown.
 * @param shared Whether another in-flight state is used instead of this one, which then leaves the opening to it.
 * @returns The in-flight state of the dialog.
 */
export const useDialogFlight = (visible: boolean | undefined = true, shared = false): DialogFlight => {
    const context = useHostedDialogContext();
    const ownTracker = useRef<OpeningTracker>(undefined as unknown as OpeningTracker);
    ownTracker.current ??= new OpeningTracker();
    const closeDialog = context?.closeDialog;
    let tracker = ownTracker.current;
    if (closeDialog) {
        tracker = trackers.get(closeDialog) ?? tracker;
        trackers.set(closeDialog, tracker);
    }
    const tracksOpenings = context?.opening === undefined && !shared;

    useLayoutEffect(() => {
        if (!tracksOpenings) return undefined;
        if (!visible) {
            if (tracker.shown === 0) tracker.sawHidden = true;
            return undefined;
        }
        if (tracker.shown === 0 && tracker.sawHidden) {
            tracker.opening = new Opening();
            tracker.sawHidden = false;
        }
        tracker.shown++;
        return () => {
            tracker.shown--;
            // A remount commits its cleanup and its next effect together, so by the time this microtask runs a
            // dialog that stays shown is counted again; one that is still uncounted was closed or unmounted.
            queueMicrotask(() => { if (tracker.shown === 0) tracker.sawHidden = true; });
        };
    }, [visible, tracksOpenings, tracker]);

    // Kept current without changing identity, so a rebuilt context object never invalidates a reservation.
    const latestContext = useRef(context);
    latestContext.current = context;

    return useMemo<DialogFlight>(() => {
        const capture = () => {
            const taken = tracker.opening;
            const token = latestContext.current?.opening;
            const current = () => token !== undefined
                ? (latestContext.current?.opening ?? token).isOpen !== false
                : tracker.opening === taken;
            return { taken, current };
        };
        return {
            begin: (kind) => {
                const { taken, current } = capture();
                return reserve(taken, kind, current, (result) => latestContext.current?.closeDialog?.(result));
            },
            snapshot: () => capture().current,
        };
    }, [tracker]);
};
