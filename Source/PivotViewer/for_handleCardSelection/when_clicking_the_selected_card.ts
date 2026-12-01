// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, it, vi } from 'vitest';
import { a_card_selection } from './given/a_card_selection';

vi.mock('../utils/animations', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../utils/animations')>()),
    animateZoomAndScroll: vi.fn(() => () => undefined),
    smoothScrollTo: vi.fn(),
}));

const before = { zoom: 1, scrollLeft: 10, scrollTop: 20 };

describe('when clicking the selected card', () => {
    describe('without a remembered view', () => {
        const selection = a_card_selection({ itemId: 2, selectedItemId: '2' });

        it('should deselect the item', () => selection.effects.should.deep.equal([['selected', null]]));
    });

    describe('in collection mode', () => {
        const selection = a_card_selection({ itemId: 2, selectedItemId: 2, viewMode: 'collection', preSelectionState: before });

        it('should deselect the item and forget the view', () =>
            selection.effects.should.deep.equal([['selected', null], ['preSelection', null]]));

        it('should scroll back to the remembered view', () => selection.scrolls[0].slice(1).should.deep.equal([10, 20, true]));
    });

    describe('in grouped mode after zooming in', () => {
        const selection = a_card_selection({ itemId: 2, selectedItemId: 2, zoomLevel: 2, preSelectionState: before });
        const animation = selection.animation!;

        it('should start zooming', () => selection.effects.should.deep.equal([['zooming', true]]));

        it('should zoom back out to the remembered view', () =>
            animation.should.include({ startZoom: 2, targetZoom: 1, targetScrollLeft: 10, targetScrollTop: 20 }));

        it('should deselect the item when the animation completes', () => {
            animation.onComplete!();
            selection.effects.slice(1).should.deep.equal([['zooming', false], ['selected', null], ['preSelection', null]]);
        });
    });
});
