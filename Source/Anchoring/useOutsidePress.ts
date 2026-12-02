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

    // React's root listeners run before the document's bubble phase, so the mark is set by then.
    useEffect(() => {
        if (!enabled) return undefined;
        const handlePress = (event: Event) => {
            if (insideEvents.current.has(event)) return;
            const target = event.target;
            const inside = latest.current.insideRefs.some(ref => target instanceof Node && ref.current?.contains(target));
            if (!inside) latest.current.onOutsidePress(event);
        };
        document.addEventListener('pointerdown', handlePress);
        return () => document.removeEventListener('pointerdown', handlePress);
    }, [enabled]);

    const onPointerDownCapture = useCallback((event: PointerEvent) => {
        insideEvents.current.add(event.nativeEvent);
    }, []);
    return { onPointerDownCapture };
};
