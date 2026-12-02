// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { beforeEach, describe, it, vi } from 'vitest';
import { a_card_selection, type CardSelection } from '../given/a_card_selection';

vi.mock('../../utils/animations', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../utils/animations')>()),
    animateZoomAndScroll: vi.fn(() => () => undefined),
    smoothScrollTo: vi.fn(),
}));

describe('when selecting the first card in collection mode', () => {
    let selection: CardSelection;

    beforeEach(() => {
        selection = a_card_selection({ viewMode: 'collection' });
    });

    it('should remember the view, select the item and start zooming in that order', () =>
        selection.effects.should.deep.equal([
            ['preSelection', { zoom: 1, scrollLeft: 50, scrollTop: 60 }],
            ['selected', 'sample'],
            ['zooming', true],
        ]));

    it('should scroll the card to the center of the whole view without zooming', () =>
        selection.animation!.should.include({ startZoom: 1, targetZoom: 1, targetScrollLeft: 600, targetScrollTop: 528 }));

    it('should stop zooming when the animation completes', () => {
        selection.animation!.onComplete!();
        selection.effects.at(-1)!.should.deep.equal(['zooming', false]);
    });
});
