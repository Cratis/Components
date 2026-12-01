// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_range_histogram_filter } from './given/a_range_histogram_filter';

const left = '.pv-range-handle-left';
const right = '.pv-range-handle-right';
const selection = '.pv-range-selection';

let context: a_range_histogram_filter;

beforeEach(() => {
    context = new a_range_histogram_filter();
    context.render({ values: [10, 50, 90], min: 0, max: 100, buckets: 10, selectedRange: [20, 60] });
    context.widthIs(200);
});
afterEach(() => context.unmount());

describe.each([
    { name: 'the left handle inside the bounds', handle: left, to: 120, range: [30, 60] },
    { name: 'the left handle below the minimum', handle: left, to: 0, range: [0, 60] },
    { name: 'the left handle past the right handle', handle: left, to: 300, range: [59, 60] },
    { name: 'the right handle inside the bounds', handle: right, to: 140, range: [20, 80] },
    { name: 'the right handle above the maximum', handle: right, to: 400, range: [20, 100] },
    { name: 'the right handle past the left handle', handle: right, to: -200, range: [20, 21] },
    { name: 'the selection inside the bounds', handle: selection, to: 120, range: [30, 70] },
    { name: 'the selection above the maximum', handle: selection, to: 300, range: [60, 100] },
    { name: 'the selection below the minimum', handle: selection, to: -100, range: [0, 40] },
])('when dragging $name', ({ handle, to, range }) => {
    beforeEach(() => {
        context.press(handle, 100);
        context.moveTo(to);
    });

    it('should emit the dragged range', () => {
        context.emittedRanges.should.deep.equal([range]);
    });

    it('should report the move as a user change with the native event', () => {
        const meta = context.onChange.mock.calls[0][1];
        meta.source.should.equal('user');
        (meta.nativeEvent instanceof MouseEvent).should.equal(true);
        meta.nativeEvent.clientX.should.equal(to);
    });
});

describe('when pressing a handle', () => {
    let pressed: boolean;

    beforeEach(() => {
        const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: 100 });
        context.element(left).dispatchEvent(event);
        pressed = event.defaultPrevented;
    });

    it('should prevent the default action', () => {
        pressed.should.equal(true);
    });
});

describe('when dragging repeatedly before releasing', () => {
    beforeEach(() => {
        context.press(left, 100);
        context.moveTo(120);
        context.moveTo(140);
    });

    it('should measure every move from where the drag started', () => {
        context.emittedRanges.should.deep.equal([[30, 60], [40, 60]]);
    });
});

describe('when moving after the drag was released', () => {
    beforeEach(() => {
        context.press(left, 100);
        context.moveTo(120);
        context.release();
        context.moveTo(160);
    });

    it('should stop following the mouse', () => {
        context.emittedRanges.should.deep.equal([[30, 60]]);
    });
});

describe('when moving without pressing a handle', () => {
    beforeEach(() => context.moveTo(160));

    it('should emit nothing', () => {
        context.onChange.mock.calls.length.should.equal(0);
    });
});

describe('when dragging without a selected range', () => {
    beforeEach(() => {
        context.render({ values: [10, 50, 90], min: 0, max: 100, buckets: 10, selectedRange: null });
        context.press(right, 100);
        context.moveTo(60);
    });

    it('should drag from the full range', () => {
        context.emittedRanges.should.deep.equal([[0, 80]]);
    });
});

describe('when unmounting during a drag', () => {
    beforeEach(() => {
        context.press(left, 100);
        context.unmount();
        context.moveTo(120);
    });

    it('should stop following the mouse', () => {
        context.onChange.mock.calls.length.should.equal(0);
    });
});
