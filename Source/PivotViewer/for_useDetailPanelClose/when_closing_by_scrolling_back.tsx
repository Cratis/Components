// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import type { ViewMode } from '../components/Toolbar';
import { BASE_CARD_HEIGHT, BASE_CARD_WIDTH } from '../utils/constants';
import { a_detail_panel_close, resolvedItemId } from './given/a_detail_panel_close';

vi.mock('../utils/animations', () => ({ animateZoomAndScroll: vi.fn(), smoothScrollTo: vi.fn() }));
vi.mock('../utils/idResolution', () => ({ resolveLayoutItemId: vi.fn(), getCardPositionFromLayout: vi.fn() }));
vi.mock('../utils/cardPosition', () => ({ createCardPositionCallbacks: vi.fn() }));

let context: a_detail_panel_close;

beforeEach(() => {
    context = new a_detail_panel_close();
});
afterEach(() => context.unmount());

describe.each([
    { name: 'in collection mode with a changed zoom', viewMode: 'collection' as ViewMode, zoomLevel: 2, hasCardPosition: true },
    { name: 'in collection mode without a card position', viewMode: 'collection' as ViewMode, zoomLevel: 2, hasCardPosition: false },
    { name: 'in grouped mode with an unchanged zoom', viewMode: 'grouped' as ViewMode, zoomLevel: 0.5, hasCardPosition: true },
    { name: 'in grouped mode with a zoom change within the tolerance', viewMode: 'grouped' as ViewMode, zoomLevel: 0.5005, hasCardPosition: true },
    { name: 'in grouped mode with a changed zoom but no card position', viewMode: 'grouped' as ViewMode, zoomLevel: 2, hasCardPosition: false },
])('when closing $name', ({ viewMode, zoomLevel, hasCardPosition }) => {
    beforeEach(() => {
        if (!hasCardPosition) context.getCardPositionFromLayout.mockReturnValue(null);
        context.closeWith({
            selectedItem: context.item,
            preSelectionState: { zoom: 0.5, scrollLeft: 120, scrollTop: 80 },
            zoomLevel,
            viewMode,
            hasContainer: true,
        });
    });

    it('should clear the selection, smoothly scroll back and then clear the pre-selection state', () => {
        context.callOrder.should.deep.equal([
            ['resolveLayoutItemId', context.data, context.item, context.layout, context.resolveId],
            ['getCardPositionFromLayout', resolvedItemId, context.layout, BASE_CARD_WIDTH, BASE_CARD_HEIGHT],
            ['setSelectedItem', null],
            ['smoothScrollTo', context.container, 120, 80, true],
            ['setPreSelectionState', null],
        ]);
    });

    it('should not zoom', () => {
        context.setZoomLevel.mock.calls.length.should.equal(0);
        context.setIsZooming.mock.calls.length.should.equal(0);
    });
});
