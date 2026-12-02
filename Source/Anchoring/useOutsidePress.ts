// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/**
 * Calls back when a pointer press lands outside every given element.
 * @param enabled - Whether presses are watched.
 * @param insideRefs - The elements a press may land on without counting as outside.
 * @param onOutsidePress - Called with the press that landed outside.
 */
export const useOutsidePress = (
    enabled: boolean,
    insideRefs: ReadonlyArray<RefObject<HTMLElement | null>>,
    onOutsidePress: (event: Event) => void,
): void => {
    const latest = useRef({ insideRefs, onOutsidePress });
    latest.current = { insideRefs, onOutsidePress };

    useEffect(() => {
        if (!enabled) return undefined;
        const handlePress = (event: Event) => {
            const target = event.target;
            const inside = latest.current.insideRefs.some(ref => target instanceof Node && ref.current?.contains(target));
            if (!inside) latest.current.onOutsidePress(event);
        };
        document.addEventListener('pointerdown', handlePress, true);
        return () => document.removeEventListener('pointerdown', handlePress, true);
    }, [enabled]);
};
