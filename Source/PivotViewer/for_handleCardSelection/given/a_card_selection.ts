// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { vi } from 'vitest';
import { animateZoomAndScroll, smoothScrollTo, type ZoomScrollAnimationParams } from '../../utils/animations';
import { handleCardSelection, type CardClickHandlerParams } from '../../utils/selection';

export const card = { x: 1000, y: 1000, width: 200, height: 176 };

export type Effect = [string, unknown];

export interface CardSelection {
    params: CardClickHandlerParams<string>;
    effects: Effect[];
    animation?: ZoomScrollAnimationParams;
    scrolls: unknown[][];
}

/**
 * Clicks a card with the animations module mocked by the calling spec, and records what the click did.
 * @param overrides The click parameters that differ from a first click on a grouped card at zoom 1.
 * @returns The click parameters, the state changes in order, and the animation and scrolls it requested.
 */
export const a_card_selection = (overrides: Partial<CardClickHandlerParams<string>> = {}): CardSelection => {
    vi.mocked(animateZoomAndScroll).mockClear();
    vi.mocked(smoothScrollTo).mockClear();
    const effects: Effect[] = [];
    const container = { scrollLeft: 50, scrollTop: 60, clientWidth: 1000, clientHeight: 800 } as unknown as HTMLElement;
    const params: CardClickHandlerParams<string> = {
        item: 'sample',
        itemId: 2,
        selectedItemId: null,
        container,
        cardPosition: card,
        viewMode: 'grouped',
        zoomLevel: 1,
        preSelectionState: null,
        setZoomLevel: (zoom) => effects.push(['zoom', zoom]),
        setIsZooming: (isZooming) => effects.push(['zooming', isZooming]),
        setSelectedItem: (item) => effects.push(['selected', item]),
        setPreSelectionState: (state) => effects.push(['preSelection', state]),
        ...overrides,
    };
    handleCardSelection(params);
    return {
        params,
        effects,
        animation: vi.mocked(animateZoomAndScroll).mock.calls[0]?.[0],
        scrolls: [...vi.mocked(smoothScrollTo).mock.calls],
    };
};
