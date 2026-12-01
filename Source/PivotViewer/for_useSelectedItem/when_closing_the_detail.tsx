// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_selected_item_hook } from './given/a_selected_item_hook';

const a = { id: 'a' };

let context: a_selected_item_hook;
let cardA: Element;

beforeEach(() => {
    context = new a_selected_item_hook();
    cardA = context.addCard('a', 800, 500);
    context.scrollPositionIs(100, 50);
});
afterEach(() => context.unmount());

describe.each([
    { name: 'closing the detail', close: (c: a_selected_item_hook) => c.closeDetail() },
    { name: 'clearing the selection', close: (c: a_selected_item_hook) => c.clearSelection() },
])('when $name with nothing selected', ({ close }) => {
    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 2 });
        close(context);
    });

    it('should neither scroll nor zoom', () => {
        context.scrollTo.mock.calls.length.should.equal(0);
        context.setZoomLevel.mock.calls.length.should.equal(0);
        (context.result.selectedItem === null).should.equal(true);
    });
});

describe.each([
    { name: 'closing the detail', close: (c: a_selected_item_hook) => c.closeDetail() },
    { name: 'clearing the selection', close: (c: a_selected_item_hook) => c.clearSelection() },
])('when $name in the collection view', ({ close }) => {
    beforeEach(() => {
        context.render({ viewMode: 'collection' });
        context.click(a, cardA);
        close(context);
    });

    it('should deselect the card', () => {
        (context.result.selectedItem === null).should.equal(true);
    });

    it('should smoothly return to where the selection started', () => {
        context.scrollTo.mock.calls[1].should.deep.equal([{ left: 100, top: 50, behavior: 'smooth' }]);
    });

    it('should not zoom', () => {
        context.setZoomLevel.mock.calls.length.should.equal(0);
    });
});

describe('when closing the detail in the grouped view at the zoom the selection started at', () => {
    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 3 });
        context.click(a, cardA);
        context.closeDetail();
    });

    it('should deselect the card', () => {
        (context.result.selectedItem === null).should.equal(true);
    });

    it('should restore the zoom and smoothly return to where the selection started', () => {
        context.setZoomLevel.mock.calls.should.deep.equal([[3]]);
        context.scrollTo.mock.calls[1].should.deep.equal([{ left: 100, top: 50, behavior: 'smooth' }]);
    });

    it('should not animate', () => {
        context.frames.size.should.equal(0);
        context.result.isZooming.should.equal(false);
    });
});

describe('when closing the detail in the grouped view after zooming and the card is no longer rendered', () => {
    const missing = { id: 'missing' };

    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 3 });
        context.click(missing, cardA);
        context.render({ viewMode: 'grouped', zoomLevel: 2 });
        context.closeDetail();
    });

    it('should deselect the card', () => {
        (context.result.selectedItem === null).should.equal(true);
    });

    it('should jump back to the zoom and smoothly return to where the selection started', () => {
        context.setZoomLevel.mock.calls.should.deep.equal([[3]]);
        context.scrollTo.mock.calls.should.deep.equal([[{ left: 100, top: 50, behavior: 'smooth' }]]);
    });
});

describe('when closing the detail in the grouped view after zooming in on the card', () => {
    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 1 });
        context.click(a, cardA);
        context.runFrames(1000, 1150, 1300, 1316);
        context.setZoomLevel.mockClear();
        context.render({ viewMode: 'grouped', zoomLevel: 1.2 });
        context.closeDetail();
    });

    it('should keep the card selected while zooming back out', () => {
        (context.result.selectedItem === a).should.equal(true);
        context.result.isZooming.should.equal(true);
        context.scrollBehavior.should.equal('auto');
    });

    describe('and half the animation has passed', () => {
        beforeEach(() => context.runFrames(2000, 2150));

        it('should ease the zoom back towards the zoom the selection started at', () => {
            context.setZoomLevel.mock.calls[1][0].should.be.closeTo(1.025, 1e-9);
        });

        it('should move the card back towards where it was', () => {
            context.container.scrollLeft.should.be.closeTo(157.5, 1e-9);
            context.container.scrollTop.should.be.closeTo(73.4375, 1e-9);
        });
    });

    describe('and the animation has completed', () => {
        beforeEach(() => context.runFrames(2000, 2150, 2300));

        it('should deselect the card and stop zooming', () => {
            (context.result.selectedItem === null).should.equal(true);
            context.result.isZooming.should.equal(false);
            context.scrollBehavior.should.equal('');
        });

        it('should return exactly to where the selection started', () => {
            context.setZoomLevel.mock.calls[2][0].should.be.closeTo(1, 1e-9);
            context.container.scrollLeft.should.equal(100);
            context.container.scrollTop.should.equal(50);
        });

        it('should not schedule more frames', () => {
            context.frames.size.should.equal(0);
        });
    });
});
