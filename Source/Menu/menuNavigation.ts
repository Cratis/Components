// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

const itemSelector = '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])';
const tabbableSelector = [
    'a[href]',
    'button:not(:disabled)',
    'input:not(:disabled):not([type="hidden"])',
    'select:not(:disabled)',
    'textarea:not(:disabled)',
    '[tabindex]:not([tabindex="-1"])',
].join(',');

/** The enabled menu items inside a panel, in document order. */
export const menuItemsOf = (panel: HTMLElement): HTMLElement[] =>
    Array.from(panel.querySelectorAll<HTMLElement>(itemSelector));

/** The elements Tab can reach inside a panel, in document order. */
export const tabbablesOf = (panel: HTMLElement): HTMLElement[] =>
    Array.from(panel.querySelectorAll<HTMLElement>(tabbableSelector));

/**
 * The item an arrow, Home or End key moves to. Arrow keys wrap around the ends.
 * @param items - The enabled items.
 * @param current - The focused element, if it is one of them.
 * @param key - The key pressed.
 * @returns The item to focus, or undefined when the key does not navigate.
 */
export const nextMenuItem = (items: HTMLElement[], current: Element | null, key: string): HTMLElement | undefined => {
    if (items.length === 0) return undefined;
    const index = current instanceof HTMLElement ? items.indexOf(current) : -1;
    switch (key) {
        case 'ArrowDown': return items[(index + 1) % items.length];
        case 'ArrowUp': return items[index <= 0 ? items.length - 1 : index - 1];
        case 'Home': return items[0];
        case 'End': return items[items.length - 1];
        default: return undefined;
    }
};

/**
 * The element Tab moves to inside a panel that keeps focus within itself.
 * @param tabbables - The elements Tab can reach.
 * @param current - The focused element.
 * @param backwards - Whether Shift is held.
 * @returns The element to focus when Tab would leave the panel, otherwise undefined.
 */
export const cycledTabTarget = (tabbables: HTMLElement[], current: Element | null, backwards: boolean): HTMLElement | undefined => {
    if (tabbables.length === 0) return undefined;
    const first = tabbables[0];
    const last = tabbables[tabbables.length - 1];
    if (backwards && (current === first || !tabbables.includes(current as HTMLElement))) return last;
    if (!backwards && (current === last || !tabbables.includes(current as HTMLElement))) return first;
    return undefined;
};
