// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_range_histogram_filter } from './given/a_range_histogram_filter';

let context: a_range_histogram_filter;

beforeEach(() => { context = new a_range_histogram_filter(); });
afterEach(() => context.unmount());

describe('when rendering the histogram of numeric values', () => {
    beforeEach(() => context.render({ values: [1, 2, 3, 9, 10], min: 0, max: 10, buckets: 5, selectedRange: null }));

    it('should count values into buckets with the maximum included in the last one', () => {
        context.bars.map((bar) => bar.title).should.deep.equal([
            '0 - 2: 1 items',
            '2 - 4: 2 items',
            '4 - 6: 0 items',
            '6 - 8: 0 items',
            '8 - 10: 2 items',
        ]);
    });

    it('should size every bar relative to the fullest bucket', () => {
        context.bars.map((bar) => bar.style.height).should.deep.equal(['50%', '100%', '0%', '0%', '100%']);
    });

    it('should label the full range when nothing is selected', () => {
        context.labels.should.deep.equal(['0', '10']);
    });

    it('should not offer to clear the range', () => {
        (context.clearButton === null).should.equal(true);
    });

    it('should span the selection across the whole track', () => {
        const selection = context.element('.pv-range-selection');
        selection.style.left.should.equal('0%');
        selection.style.width.should.equal('100%');
    });
});

describe('when rendering the histogram of mixed primitive values', () => {
    beforeEach(() => context.render({
        values: [true, null, undefined, 'abc', '7', new Date(3)],
        min: 0,
        max: 10,
        buckets: 5,
        selectedRange: null,
    }));

    it('should count numeric conversions and skip values that are not numbers', () => {
        context.bars.map((bar) => bar.title).should.deep.equal([
            '0 - 2: 2 items',
            '2 - 4: 1 items',
            '4 - 6: 0 items',
            '6 - 8: 1 items',
            '8 - 10: 0 items',
        ]);
    });
});

describe('when rendering values outside the bounds', () => {
    beforeEach(() => context.render({ values: [-1, 15], min: 0, max: 10, buckets: 2, selectedRange: null }));

    it('should drop values below the minimum and fold values above the maximum into the last bucket', () => {
        context.bars.map((bar) => bar.title).should.deep.equal(['0 - 5: 0 items', '5 - 10: 1 items']);
    });
});

describe('when rendering fractional bucket bounds', () => {
    beforeEach(() => context.render({ values: [0.2], min: 0, max: 1, buckets: 2, selectedRange: [0.25, 1] }));

    it('should format fractional values with one decimal', () => {
        context.bars.map((bar) => bar.title).should.deep.equal(['0 - 0.5: 1 items', '0.5 - 1: 0 items']);
    });

    it('should format the selected range labels the same way', () => {
        context.labels.should.deep.equal([(0.25).toFixed(1), '1']);
    });
});

describe('when rendering without the default bucket count', () => {
    beforeEach(() => context.render({ values: [5], min: 0, max: 100, selectedRange: null }));

    it('should divide the range into twenty buckets', () => {
        context.bars.length.should.equal(20);
    });
});

describe.each([
    { name: 'the bounds are equal', min: 5, max: 5, values: [5] },
    { name: 'the bounds are inverted', min: 10, max: 0, values: [5] },
    { name: 'no value is numeric', min: 0, max: 10, values: ['abc', undefined] },
])('when rendering where $name', ({ min, max, values }) => {
    beforeEach(() => context.render({ values, min, max, buckets: 4, selectedRange: null }));

    it('should render no bars', () => {
        context.bars.length.should.equal(0);
    });
});

describe('when rendering with equal bounds', () => {
    beforeEach(() => context.render({ values: [5], min: 5, max: 5, selectedRange: [5, 5] }));

    it('should place both handles at the start of the track', () => {
        context.element('.pv-range-handle-left').style.left.should.equal('0%');
        context.element('.pv-range-handle-right').style.left.should.equal('0%');
    });
});

describe('when rendering a selected range', () => {
    beforeEach(() => context.render({ values: [1, 3, 5, 7], min: 0, max: 10, buckets: 5, selectedRange: [2, 5] }));

    it('should mark the buckets fully inside the range', () => {
        context.bars.map((bar) => bar.classList.contains('in-range')).should.deep.equal([false, true, false, false, false]);
    });

    it('should mark the buckets that only overlap the range', () => {
        context.bars.map((bar) => bar.classList.contains('partial')).should.deep.equal([false, false, true, false, false]);
    });

    it('should place the handles at the range bounds', () => {
        context.element('.pv-range-handle-left').style.left.should.equal('20%');
        context.element('.pv-range-handle-right').style.left.should.equal('50%');
    });

    it('should span the selection between the handles', () => {
        const selection = context.element('.pv-range-selection');
        selection.style.left.should.equal('20%');
        selection.style.width.should.equal('30%');
    });

    it('should label the selected bounds', () => {
        context.labels.should.deep.equal(['2', '5']);
    });

    it('should offer to clear the range', () => {
        (context.clearButton === null).should.equal(false);
    });
});
