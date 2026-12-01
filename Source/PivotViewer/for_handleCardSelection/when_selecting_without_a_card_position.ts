// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, it, vi } from 'vitest';
import type { CardClickHandlerParams } from '../utils/selection';
import { a_card_selection } from './given/a_card_selection';

vi.mock('../utils/animations', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../utils/animations')>()),
    animateZoomAndScroll: vi.fn(() => () => undefined),
    smoothScrollTo: vi.fn(),
}));

const scenarios: ReadonlyArray<[string, Partial<CardClickHandlerParams<string>>, string[]]> = [
    ['the first card in collection mode', { viewMode: 'collection' }, ['preSelection', 'selected']],
    ['the first card in grouped mode', { viewMode: 'grouped' }, ['preSelection', 'selected']],
    ['another card', { selectedItemId: 1 }, ['selected']],
];

for (const [scenario, overrides, effects] of scenarios) {
    describe(`when selecting ${scenario} without a card position`, () => {
        const selection = a_card_selection({ ...overrides, cardPosition: null });

        it('should only select the item', () => selection.effects.map(([effect]) => effect).should.deep.equal(effects));
        it('should not animate', () => (selection.animation === undefined).should.be.true);
        it('should not scroll', () => selection.scrolls.should.be.empty);
    });
}
