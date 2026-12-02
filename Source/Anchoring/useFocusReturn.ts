// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** Controls for {@link useFocusReturn}. */
export interface FocusReturn {
    /**
     * Sets whether the next close skips the focus return. Call it with every close request, so a close the
     * host ignored cannot leave a skip behind for a later close.
     */
    skipNext: (skip: boolean) => void;
}

/**
 * Returns focus to a target when an open surface closes, unless focus has already moved on to something
 * else (a dialog an item opened, another control). Focus that was inside the surface has fallen to the
 * document body by then, which counts as not moved.
 * @param isOpen - Whether the surface is open.
 * @param targetRef - The element that receives focus on close, normally the trigger.
 * @returns Controls to skip the return for one close.
 */
export const useFocusReturn = (isOpen: boolean, targetRef: RefObject<HTMLElement | null>): FocusReturn => {
    const wasOpen = useRef(false);
    const skip = useRef(false);

    useEffect(() => {
        if (wasOpen.current && !isOpen && !skip.current) {
            const active = document.activeElement;
            if (active === null || active === document.body) targetRef.current?.focus();
        }
        if (!isOpen) skip.current = false;
        wasOpen.current = isOpen;
    }, [isOpen, targetRef]);

    const skipNext = useCallback((skipReturn: boolean) => {
        skip.current = skipReturn;
    }, []);
    return { skipNext };
};
