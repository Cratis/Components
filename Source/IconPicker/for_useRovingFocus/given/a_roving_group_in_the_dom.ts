// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useRovingFocus } from '../../useRovingFocus';

/** A mounted group of roving items. */
export interface RovingGroupInTheDom {
    container: HTMLDivElement;
    root: Root;
    items: () => HTMLButtonElement[];
    tabIndexes: () => number[];
    setCount: (count: number) => Promise<void>;
}

const RovingGroup = ({ count, columns, preferredIndex }: { count: number; columns: number; preferredIndex?: number }) => {
    const roving = useRovingFocus(count, columns, preferredIndex);
    return createElement(
        'div',
        { ref: roving.containerRef, onKeyDown: roving.onKeyDown },
        Array.from({ length: count }, (_, index) =>
            createElement('button', { key: index, ...roving.itemProps(index) }, createElement('span', null, `Item ${index}`))),
    );
};

/**
 * Renders a group of roving items.
 * @param count How many items there are.
 * @param columns How many items make a row.
 * @param preferredIndex The item to make the tab stop before focus moves.
 * @returns The mounted group.
 */
export const renderGroup = async (count: number, columns: number, preferredIndex?: number): Promise<RovingGroupInTheDom> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const renderWith = async (itemCount: number) => {
        await act(async () => {
            root.render(createElement(RovingGroup, { count: itemCount, columns, preferredIndex }));
        });
    };
    await renderWith(count);
    const items = () => [...container.querySelectorAll('button')];
    return { container, root, items, tabIndexes: () => items().map(item => item.tabIndex), setCount: renderWith };
};

/**
 * Unmounts a group rendered with {@link renderGroup}.
 * @param group The mounted group.
 */
export const unmountGroup = async (group: RovingGroupInTheDom) => {
    await act(async () => group.root.unmount());
    group.container.remove();
};

/**
 * Presses a key in an element.
 * @param element The element the key is pressed in.
 * @param key The key.
 * @param modifiers The modifier keys held down.
 * @returns Whether the press was left to the browser, that is, not prevented.
 */
export const press = async (element: Element, key: string, modifiers: KeyboardEventInit = {}) => {
    let notPrevented = true;
    await act(async () => {
        notPrevented = element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers }));
    });
    return notPrevented;
};
