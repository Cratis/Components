// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, it, vi } from 'vitest';
import type { ViewMode } from '../components/Toolbar';
import { a_card_selection } from './given/a_card_selection';

vi.mock('../utils/animations', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../utils/animations')>()),
    animateZoomAndScroll: vi.fn(() => () => undefined),
    smoothScrollTo: vi.fn(),
}));

const centeredScrollLeft: ReadonlyArray<[ViewMode, number]> = [
    ['grouped', 790],
    ['collection', 600],
];

for (const [viewMode, scrollLeft] of centeredScrollLeft) {
    describe(`when selecting another card in ${viewMode} mode`, () => {
        const selection = a_card_selection({ viewMode, zoomLevel: 1, selectedItemId: 1 });
        const animation = selection.animation!;

        it('should select the item and start zooming without remembering the view', () =>
            selection.effects.should.deep.equal([['selected', 'sample'], ['zooming', true]]));

        it('should scroll the card to the center at the current zoom', () =>
            animation.should.include({ startZoom: 1, targetZoom: 1, targetScrollLeft: scrollLeft, targetScrollTop: 528 }));

        it('should stop zooming when the animation completes', () => {
            animation.onComplete!();
            selection.effects.at(-1)!.should.deep.equal(['zooming', false]);
        });
    });
}
