// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { IconPickerEntry } from '../../IconPickerEntry';
import { IconPickerTile, type IconPickerTileProps } from '../../IconPickerTile';

/** A single icon tile mounted into a real document. */
export interface TileInTheDom {
    /** The element the tile is rendered into. */
    container: HTMLDivElement;

    /** The React root rendering it. */
    root: Root;

    /** Every entry the tile asked to choose, in order. */
    chosen: IconPickerEntry[];

    /** The tile element. */
    tile: () => HTMLElement;
}

/**
 * Creates an icon entry for a tile.
 * @param extra Further entry fields.
 * @returns The entry.
 */
export const anEntry = (extra: Partial<IconPickerEntry> = {}): IconPickerEntry => ({
    library: 'example-glyphs',
    key: 'map',
    name: 'Map',
    categories: ['Places'],
    renderPreview: () => createElement('svg', { 'data-glyph': 'example-glyphs/map' }),
    ...extra,
});

/**
 * Renders an {@link IconPickerTile}.
 * @param props The tile's props, without the choose callback and the roving props.
 * @returns The mounted tile.
 */
export const renderTile = async (
    props: Omit<IconPickerTileProps, 'onChoose' | 'roving' | 'deprecatedLabel' | 'notAllowedLabel'>,
): Promise<TileInTheDom> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const chosen: IconPickerEntry[] = [];

    await act(async () => {
        root.render(
            createElement(IconPickerTile, {
                ...props,
                deprecatedLabel: 'Retired icon',
                notAllowedLabel: 'Not accepted here',
                onChoose: (entry: IconPickerEntry) => chosen.push(entry),
                roving: { tabIndex: 0, onFocus: () => undefined, 'data-roving-index': 4 },
            }),
        );
    });

    return {
        container,
        root,
        chosen,
        tile: () => container.querySelector<HTMLElement>('[data-cratis-part="tile"]')!,
    };
};

/**
 * Unmounts a tile rendered with {@link renderTile}.
 * @param tile The mounted tile.
 */
export const unmount = async (tile: TileInTheDom) => {
    await act(async () => tile.root.unmount());
    tile.container.remove();
};

/**
 * Presses a key in an element.
 * @param element The element with focus.
 * @param key The key.
 * @returns The dispatched event.
 */
export const press = async (element: Element, key: string) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    await act(async () => {
        element.dispatchEvent(event);
    });
    return event;
};

/**
 * Clicks an element.
 * @param element The element to click.
 */
export const click = async (element: Element) => {
    await act(async () => (element as HTMLElement).click());
};
