// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { computeAnchoredPlacement, type AnchoredAlign, type AnchoredSide } from '../computeAnchoredPlacement';

const viewport = { width: 800, height: 600 };
const panel = { width: 200, height: 100 };
const options = { margin: 8, offset: 4 };

const triggerAt = (left: number, top: number, width = 80, height = 30) => ({ left, top, right: left + width, bottom: top + height });

describe('when placing a panel against a trigger', () => {
    describe('with room on every side', () => {
        const cases: Array<[AnchoredSide, AnchoredAlign, { left: number; top: number }]> = [
            ['below', 'start', { left: 300, top: 234 }],
            ['below', 'end', { left: 180, top: 234 }],
            ['right', 'start', { left: 384, top: 200 }],
            ['right', 'end', { left: 384, top: 130 }],
        ];

        for (const [side, align, expected] of cases) {
            it(`should open ${side} aligned to the ${align}`, () => {
                const result = computeAnchoredPlacement({ side, align, trigger: triggerAt(300, 200), panel, viewport, ...options });
                ({ left: result.left, top: result.top }).should.deep.equal(expected);
            });
        }
    });

    describe('near a viewport edge', () => {
        const cases: Array<[string, AnchoredSide, AnchoredAlign, ReturnType<typeof triggerAt>, { left: number; top: number }]> = [
            ['the right edge below, start aligned', 'below', 'start', triggerAt(760, 100), { left: 592, top: 134 }],
            ['the left edge below, end aligned', 'below', 'end', triggerAt(0, 100), { left: 8, top: 134 }],
            ['the right edge opening right', 'right', 'start', triggerAt(760, 100), { left: 592, top: 100 }],
            ['the bottom edge opening right, end aligned', 'right', 'end', triggerAt(300, 585, 80, 30), { left: 384, top: 492 }],
            ['the top edge opening right, start aligned', 'right', 'start', triggerAt(300, 0), { left: 384, top: 8 }],
        ];

        for (const [name, side, align, trigger, expected] of cases) {
            it(`should stay inside the viewport at ${name}`, () => {
                const result = computeAnchoredPlacement({ side, align, trigger, panel, viewport, ...options });
                ({ left: result.left, top: result.top }).should.deep.equal(expected);
            });
        }
    });

    describe('below a trigger near the bottom', () => {
        it('should flip above when it does not fit below and fits above', () => {
            const result = computeAnchoredPlacement({ side: 'below', align: 'start', trigger: triggerAt(300, 540), panel, viewport, ...options });
            result.placement.should.equal('above');
            result.top.should.equal(436);
        });

        it('should stay below when it fits below', () => {
            const result = computeAnchoredPlacement({ side: 'below', align: 'start', trigger: triggerAt(300, 400), panel, viewport, ...options });
            result.placement.should.equal('below');
        });

        it('should stay below and clamp when it fits neither below nor above', () => {
            const tall = { width: 200, height: 400 };
            const result = computeAnchoredPlacement({ side: 'below', align: 'start', trigger: triggerAt(300, 250), panel: tall, viewport, ...options });
            result.placement.should.equal('below');
            result.top.should.equal(192);
        });
    });

    it('should stick to the margin when the panel is larger than the viewport', () => {
        const result = computeAnchoredPlacement({
            side: 'below', align: 'start', trigger: triggerAt(300, 200), panel: { width: 2000, height: 2000 }, viewport, ...options,
        });
        ({ left: result.left, top: result.top }).should.deep.equal({ left: 8, top: 8 });
    });

    describe('above a trigger', () => {
        const cases: Array<[string, ReturnType<typeof triggerAt>, { left: number; top: number; placement: string }]> = [
            ['fits above', triggerAt(300, 300), { left: 240, top: 196, placement: 'above' }],
            ['does not fit above but fits below', triggerAt(300, 40), { left: 240, top: 74, placement: 'below' }],
            ['is centred at the left viewport edge', triggerAt(10, 300), { left: 8, top: 196, placement: 'above' }],
            ['is centred at the right viewport edge', triggerAt(760, 300), { left: 592, top: 196, placement: 'above' }],
        ];

        for (const [name, trigger, expected] of cases) {
            it(`should place a centred panel that ${name}`, () => {
                const result = computeAnchoredPlacement({ side: 'above', align: 'center', trigger, panel, viewport, ...options });
                result.should.deep.equal(expected);
            });
        }
    });
});
