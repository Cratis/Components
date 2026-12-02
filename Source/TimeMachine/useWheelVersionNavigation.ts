// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useRef, type RefObject } from 'react';

/** What {@link useWheelVersionNavigation} needs to turn wheel gestures into version changes. */
export interface WheelVersionNavigation {
    /** The element that listens for wheel gestures. */
    containerRef: RefObject<HTMLDivElement | null>;
    /** Whether wheel navigation is active at all. */
    enabled: boolean;
    /** Whether the pointer is over a card, where the wheel scrolls the card instead. */
    isHoveringCard: boolean;
    /** The number of versions that can be selected. */
    versionCount: number;
    /** The currently selected version. */
    selectedIndex: number;
    /** How much accumulated scroll it takes to move one version. */
    scrollSensitivity: number;
    /** Invoked with the newly selected version. */
    onSelect: (index: number) => void;
}

/**
 * Picks the delta a two-finger swipe moves along: horizontal when it dominates, vertical otherwise.
 * @param event The wheel event.
 * @returns The dominant delta.
 */
export function dominantDelta(event: WheelEvent): number {
    return Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
}

/**
 * Computes the version one step in the scroll direction, kept within the available versions.
 * @param accumulated The accumulated scroll delta; its sign is the direction.
 * @param selectedIndex The currently selected version.
 * @param versionCount The number of versions.
 * @returns The version to move to.
 */
export function steppedIndex(accumulated: number, selectedIndex: number, versionCount: number): number {
    const direction = accumulated > 0 ? 1 : -1;
    return Math.max(0, Math.min(versionCount - 1, selectedIndex + direction));
}

/**
 * Moves between versions with trackpad two-finger scrolling over the container.
 * @param navigation The container, the current selection and how to change it.
 */
export function useWheelVersionNavigation({
    containerRef,
    enabled,
    isHoveringCard,
    versionCount,
    selectedIndex,
    scrollSensitivity,
    onSelect,
}: WheelVersionNavigation): void {
    const scrollAccumulatorRef = useRef(0);

    useEffect(() => {
        if (!enabled) {
            return;
        }

        const container = containerRef.current;
        if (!container) return;

        const handleWheel = (e: WheelEvent) => {
            // Only handle navigation when not hovering over a card
            if (isHoveringCard) {
                return; // Allow normal scrolling within cards
            }

            // Prevent default scrolling behavior
            e.preventDefault();

            scrollAccumulatorRef.current += dominantDelta(e);

            // Check if we've accumulated enough scroll to change version
            if (Math.abs(scrollAccumulatorRef.current) < scrollSensitivity) return;

            const newIndex = steppedIndex(scrollAccumulatorRef.current, selectedIndex, versionCount);
            if (newIndex !== selectedIndex) onSelect(newIndex);

            // Reset accumulator after version change
            scrollAccumulatorRef.current = 0;
        };

        container.addEventListener('wheel', handleWheel, { passive: false });

        return () => {
            container.removeEventListener('wheel', handleWheel);
        };
    }, [containerRef, versionCount, selectedIndex, onSelect, scrollSensitivity, isHoveringCard, enabled]);
}
