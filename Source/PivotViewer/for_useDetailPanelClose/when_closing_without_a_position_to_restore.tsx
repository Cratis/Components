// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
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

const preSelectionState = { zoom: 0.5, scrollLeft: 120, scrollTop: 80 };

describe.each([
    { name: 'there is no container', hasContainer: false, selected: true },
    { name: 'there is no selected item', hasContainer: true, selected: false },
    { name: 'there is neither a container nor a selected item', hasContainer: false, selected: false },
])('when closing and $name', ({ hasContainer, selected }) => {
    beforeEach(() => context.closeWith({
        selectedItem: selected ? context.item : null,
        preSelectionState,
        zoomLevel: 1,
        viewMode: 'grouped',
        hasContainer,
    }));

    it('should only clear the selected item', () => {
        context.callOrder.should.deep.equal([['setSelectedItem', null]]);
    });
});

describe('when closing without a pre-selection state', () => {
    beforeEach(() => context.closeWith({
        selectedItem: context.item,
        preSelectionState: null,
        zoomLevel: 1,
        viewMode: 'grouped',
        hasContainer: true,
    }));

    it('should resolve the card position and then only clear the selected item', () => {
        context.callOrder.should.deep.equal([
            ['resolveLayoutItemId', context.data, context.item, context.layout, context.resolveId],
            ['getCardPositionFromLayout', resolvedItemId, context.layout, BASE_CARD_WIDTH, BASE_CARD_HEIGHT],
            ['setSelectedItem', null],
        ]);
    });
});
