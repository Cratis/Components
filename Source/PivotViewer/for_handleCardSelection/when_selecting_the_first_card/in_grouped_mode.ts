// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { beforeEach, describe, it, vi } from 'vitest';
import { calculateCenterScrollPosition } from '../../utils/animations';
import { DETAIL_PANEL_WIDTH } from '../../utils/constants';
import { a_card_selection, card, type CardSelection } from '../given/a_card_selection';

vi.mock('../../utils/animations', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../utils/animations')>()),
    animateZoomAndScroll: vi.fn(() => () => undefined),
    smoothScrollTo: vi.fn(),
}));

describe('when selecting the first card in grouped mode', () => {
    const target = { x: 900, y: 1100, width: 200, height: 176 };
    let selection: CardSelection;

    beforeEach(() => {
        selection = a_card_selection({ targetCardPosition: target, totalHeight: 5000, startScrollPosition: { x: 70, y: 80 } });
    });

    it('should remember the view, select the item and start zooming in that order', () =>
        selection.effects.should.deep.equal([
            ['preSelection', { zoom: 1, scrollLeft: 50, scrollTop: 60 }],
            ['selected', 'sample'],
            ['zooming', true],
        ]));

    it('should zoom in from the current zoom', () =>
        selection.animation!.should.include({ startZoom: 1, targetZoom: 1.2, cardPosition: card, targetCardPosition: target }));

    it('should start from the given scroll position', () =>
        selection.animation!.should.include({ startScrollLeft: 70, startScrollTop: 80 }));

    it('should center the target card beside the detail panel at the new zoom', () => {
        const expected = calculateCenterScrollPosition(selection.params.container, target, 1.2, { detailPanelWidth: DETAIL_PANEL_WIDTH, totalHeight: 5000 });
        selection.animation!.should.include({ targetScrollLeft: expected.scrollLeft, targetScrollTop: expected.scrollTop });
    });
});
