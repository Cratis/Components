// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import { Toolbar, type ToolbarProps } from '../../Toolbar';

type Item = { category: string };

/** A mounted toolbar with a spy for every callback. */
export interface ToolbarInTheDom {
    container: HTMLDivElement;
    root: Root;
    props: ToolbarProps<Item>;
    find: <TElement extends Element = HTMLElement>(selector: string) => TElement | null;
    buttonTitled: (title: string) => HTMLButtonElement;
}

/**
 * Mounts a toolbar.
 * @param overrides The props that differ from a collection view at 100% zoom with filters available.
 * @returns The mounted toolbar.
 */
export const a_toolbar = async (overrides: Partial<ToolbarProps<Item>> = {}): Promise<ToolbarInTheDom> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const props: ToolbarProps<Item> = {
        hasFilters: true,
        filtersOpen: false,
        filteredCount: 12,
        viewMode: 'collection',
        zoomLevel: 1,
        activeDimensionKey: 'category',
        dimensions: [
            { key: 'category', label: 'Category', getValue: (item: Item) => item.category },
            { key: 'name', label: 'Name', getValue: (item: Item) => item.category },
        ],
        activeFilterCount: 0,
        onFiltersToggle: vi.fn(),
        onViewModeChange: vi.fn(),
        onZoomIn: vi.fn(),
        onZoomOut: vi.fn(),
        onZoomSlider: vi.fn(),
        onZoomReset: vi.fn(),
        onZoomChange: vi.fn(),
        onDimensionChange: vi.fn(),
        filterButtonRef: createRef<HTMLButtonElement>(),
        ...overrides,
    };
    await act(async () => root.render(<Toolbar {...props} />));
    const find = <TElement extends Element = HTMLElement>(selector: string) => container.querySelector<TElement>(selector);

    return {
        container,
        root,
        props,
        find,
        buttonTitled: (title: string) => find<HTMLButtonElement>(`button[title="${title}"]`)!,
    };
};

/**
 * Unmounts a toolbar mounted with {@link a_toolbar}.
 * @param toolbar The mounted toolbar.
 */
export const unmountToolbar = async (toolbar: ToolbarInTheDom) => {
    await act(async () => toolbar.root.unmount());
    toolbar.container.remove();
};

/**
 * Types a value into an input the way a user does.
 * @param input The input.
 * @param value The new value.
 */
export const typeInto = async (input: HTMLInputElement, value: string) => {
    await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
};
