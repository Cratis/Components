// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** Controls for {@link useFocusReturn}. */
export interface FocusReturn {
    /** Skips the focus return for the next close, for a close that must not move focus. */
    skipNext: () => void;
}

/**
 * Returns focus to a target when an open surface closes.
 * @param isOpen - Whether the surface is open.
 * @param targetRef - The element that receives focus on close, normally the trigger.
 * @returns Controls to skip the return for one close.
 */
export const useFocusReturn = (isOpen: boolean, targetRef: RefObject<HTMLElement | null>): FocusReturn => {
    const wasOpen = useRef(false);
    const skip = useRef(false);

    useEffect(() => {
        if (wasOpen.current && !isOpen && !skip.current) targetRef.current?.focus();
        if (!isOpen) skip.current = false;
        wasOpen.current = isOpen;
    }, [isOpen, targetRef]);

    const skipNext = useCallback(() => {
        skip.current = true;
    }, []);
    return { skipNext };
};
