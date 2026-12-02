// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent, RefObject } from 'react';

/** Props to spread onto the surface so presses on its React descendants count as inside. */
export interface OutsidePressSurfaceProps {
    onPointerDownCapture: (event: PointerEvent) => void;
}

/**
 * Calls back when a pointer press lands outside the surface and every given element.
 * A press counts as inside when it lands in a given element's DOM subtree or on a React descendant of the
 * surface, so content the surface portals elsewhere (a dropdown, a nested menu) is inside too.
 * @param enabled - Whether presses are watched.
 * @param insideRefs - Elements a press may land on without counting as outside, such as the trigger.
 * @param onOutsidePress - Called with the press that landed outside.
 * @returns Props to spread onto the surface's root element.
 */
export const useOutsidePress = (
    enabled: boolean,
    insideRefs: ReadonlyArray<RefObject<HTMLElement | null>>,
    onOutsidePress: (event: Event) => void,
): OutsidePressSurfaceProps => {
    const latest = useRef({ insideRefs, onOutsidePress });
    latest.current = { insideRefs, onOutsidePress };
    const insideEvents = useRef(new WeakSet<Event>());

    // Two listeners cover every press. The bubble listener judges a press at once; React's root listeners
    // run before it, so the inside mark is set by then. A press whose handler stops propagation never
    // reaches it, so a capture listener judges the same press after dispatch completes instead. Each
    // press is judged once.
    useEffect(() => {
        if (!enabled) return undefined;
        const judged = new WeakSet<Event>();
        const pending = new Set<ReturnType<typeof setTimeout>>();
        const evaluate = (event: Event) => {
            if (judged.has(event)) return;
            judged.add(event);
            if (insideEvents.current.has(event)) return;
            const target = event.target;
            const inside = latest.current.insideRefs.some(ref => target instanceof Node && ref.current?.contains(target));
            if (!inside) latest.current.onOutsidePress(event);
        };
        const deferEvaluation = (event: Event) => {
            const timer = setTimeout(() => {
                pending.delete(timer);
                evaluate(event);
            }, 0);
            pending.add(timer);
        };
        document.addEventListener('pointerdown', evaluate);
        document.addEventListener('pointerdown', deferEvaluation, true);
        return () => {
            document.removeEventListener('pointerdown', evaluate);
            document.removeEventListener('pointerdown', deferEvaluation, true);
            pending.forEach(clearTimeout);
            pending.clear();
        };
    }, [enabled]);

    const onPointerDownCapture = useCallback((event: PointerEvent) => {
        insideEvents.current.add(event.nativeEvent);
    }, []);
    return { onPointerDownCapture };
};
