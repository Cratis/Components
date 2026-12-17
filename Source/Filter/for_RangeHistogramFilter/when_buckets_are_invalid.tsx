// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { expect } from 'chai';
import { afterEach, describe, it } from 'vitest';
import { a_rendered_range_histogram, type RenderedRangeHistogram } from './given/a_rendered_range_histogram';

describe('when buckets are invalid', () => {
    let context: RenderedRangeHistogram;

    afterEach(async () => {
        await context.unmount();
    });

    const bars = () => context.container.querySelectorAll('.pv-histogram-bar').length;
    const stepRight = async () => {
        context.onChange.mockClear();
        await act(async () => {
            context.query('.pv-range-handle-right')
                .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
        });
        return context.onChange.mock.calls[0]?.[0];
    };

    for (const [buckets, expectedBars, step] of [
        [-3, 1, 100],
        [0, 1, 100],
        [2.5, 2, 50],
        [0.4, 1, 100],
        [Number.NaN, 20, 5],
        [Number.POSITIVE_INFINITY, 20, 5],
    ] as const) {
        it(`should_render_a_finite_positive_whole_number_of_bars_and_step_for_${buckets}`, async () => {
            context = await a_rendered_range_histogram({ buckets, selectedRange: [0, 40] });
            expect(bars()).to.equal(expectedBars);
            expect(await stepRight()).to.deep.equal([0, Math.min(100, 40 + step)]);
        });
    }

    it('should_leave_pre_counted_buckets_independent_of_the_count', async () => {
        context = await a_rendered_range_histogram({
            buckets: -3,
            histogram: [{ start: 0, end: 50, count: 7 }, { start: 50, end: 100, count: 3 }],
            selectedRange: [0, 40],
        });
        expect(bars()).to.equal(2);
        expect(await stepRight()).to.deep.equal([0, 100]);
    });
});
