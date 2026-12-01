// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';

/** The attribute every roving item carries, holding its index. */
const itemAttribute = 'data-roving-index';

const isRightToLeft = (element: HTMLElement) =>
    getComputedStyle(element).direction === 'rtl' || element.closest('[dir="rtl"]') !== null;

const hasModifier = (event: KeyboardEvent<HTMLElement>) => event.altKey || event.ctrlKey || event.metaKey;

/** Where a key press happens: the item's index, the row length, the item count and the key that moves forward. */
interface RovingPosition {
    index: number;
    step: number;
    count: number;
    forward: string;
}

/** Right and Left name visual directions, so which one moves forward depends on the layout. */
const horizontalMove = (key: string) => ({ index, forward }: RovingPosition) => (key === forward ? index + 1 : index - 1);

/** Up and Down move a whole row, and only when there are rows. */
const verticalMove = (rows: number) => ({ index, step }: RovingPosition) => (step > 0 ? index + rows * step : undefined);

/** The item each key moves focus to, or undefined when the key does not move focus. */
const keyMoves = new Map<string, (position: RovingPosition) => number | undefined>([
    ['ArrowRight', horizontalMove('ArrowRight')],
    ['ArrowLeft', horizontalMove('ArrowLeft')],
    ['ArrowDown', verticalMove(1)],
    ['ArrowUp', verticalMove(-1)],
    ['Home', () => 0],
    ['End', ({ count }) => count - 1],
]);

/** The index of the roving item an event happened in, or undefined when it happened outside the container's items. */
const rovingIndexOf = (target: HTMLElement, container: HTMLElement | null) => {
    const current = target.closest<HTMLElement>(`[${itemAttribute}]`);
    if (!current || !container?.contains(current)) return undefined;
    return Number(current.getAttribute(itemAttribute));
};

/** The item a key press moves focus to, or undefined when the press is left to the browser. */
const nextRovingIndex = (event: KeyboardEvent<HTMLElement>, container: HTMLElement | null, columns: number, count: number) => {
    if (hasModifier(event)) return undefined;
    const index = rovingIndexOf(event.target as HTMLElement, container);
    if (index === undefined || !container) return undefined;
    const step = columns > 0 ? columns : 0;
    // Right and Left name visual directions, so they swap places in a right-to-left layout.
    const forward = isRightToLeft(container) ? 'ArrowLeft' : 'ArrowRight';
    return keyMoves.get(event.key)?.({ index, step, count, forward });
};

const isWithinItems = (index: number, count: number) => index >= 0 && index < count;

const isPastLastItem = (focusedIndex: number | undefined, count: number) => focusedIndex !== undefined && focusedIndex >= count;

/** The tab stop falls back to the preferred item when the focused one is no longer in the list. */
const resolveTabStop = (focusedIndex: number | undefined, count: number, preferredIndex: number) =>
    focusedIndex !== undefined && focusedIndex < count ? focusedIndex : Math.min(Math.max(preferredIndex, 0), Math.max(count - 1, 0));

/** What {@link useRovingFocus} hands to the container and each item. */
export interface RovingFocus {
    /** The container the items live in. */
    containerRef: RefObject<HTMLDivElement | null>;

    /** Moves focus between items; put on the container. */
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;

    /**
     * The props of the item at an index: its tab stop, its index marker, and the focus handler that
     * keeps the tab stop where focus last was.
     * @param index The item's index.
     */
    itemProps: (index: number) => {
        tabIndex: number;
        onFocus: () => void;
        [attribute: `data-${string}`]: number;
    };
}

/**
 * A roving tab stop over a row or grid of items: one item is reachable with Tab, and the arrow keys,
 * Home and End move focus among the rest. Items are located through their `data-roving-index`
 * attribute, so they can be any element.
 * @param count How many items there are.
 * @param columns How many items make a row. Zero for a single row, where only Left/Right move focus.
 * @param preferredIndex The item to make the tab stop when focus has not moved yet, such as the selection.
 * @returns What to put on the container and on each item.
 */
export const useRovingFocus = (count: number, columns: number, preferredIndex = 0): RovingFocus => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [focusedIndex, setFocusedIndex] = useState<number | undefined>();

    const tabStop = resolveTabStop(focusedIndex, count, preferredIndex);

    useEffect(() => {
        if (isPastLastItem(focusedIndex, count)) setFocusedIndex(undefined);
    }, [count, focusedIndex]);

    const focusItem = (index: number) => {
        const target = containerRef.current?.querySelector<HTMLElement>(`[${itemAttribute}="${index}"]`);
        if (!target) return;
        setFocusedIndex(index);
        target.focus();
    };

    const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        const next = nextRovingIndex(event, containerRef.current, columns, count);
        if (next === undefined) return;
        event.preventDefault();
        if (isWithinItems(next, count)) focusItem(next);
    };

    return {
        containerRef,
        onKeyDown,
        itemProps: index => ({
            tabIndex: index === tabStop ? 0 : -1,
            onFocus: () => setFocusedIndex(index),
            [itemAttribute]: index,
        }),
    };
};
