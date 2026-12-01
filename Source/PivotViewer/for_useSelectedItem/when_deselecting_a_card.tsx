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

describe('when clicking the selected card in the collection view', () => {
    beforeEach(() => {
        context.render({ viewMode: 'collection' });
        context.click(a, cardA);
        context.click(a, cardA);
    });

    it('should deselect it', () => {
        (context.result.selectedItem === null).should.equal(true);
    });

    it('should smoothly return to where the selection started', () => {
        context.scrollTo.mock.calls[1].should.deep.equal([{ left: 100, top: 50, behavior: 'smooth' }]);
    });

    describe('and a card is selected again from somewhere else', () => {
        beforeEach(() => {
            context.scrollPositionIs(10, 20);
            context.click(a, cardA);
            context.click(a, cardA);
        });

        it('should return to where the new selection started', () => {
            context.scrollTo.mock.calls[3].should.deep.equal([{ left: 10, top: 20, behavior: 'smooth' }]);
        });
    });
});

describe('when clicking the selected card in the grouped view at the zoom it was selected at', () => {
    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 3 });
        context.click(a, cardA);
        context.click(a, cardA);
    });

    it('should deselect it', () => {
        (context.result.selectedItem === null).should.equal(true);
    });

    it('should smoothly return to where the selection started without zooming', () => {
        context.scrollTo.mock.calls[1].should.deep.equal([{ left: 100, top: 50, behavior: 'smooth' }]);
        context.setZoomLevel.mock.calls.length.should.equal(0);
        context.frames.size.should.equal(0);
    });
});

describe('when clicking the selected card in the grouped view after zooming in on it', () => {
    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 1 });
        context.click(a, cardA);
        context.runFrames(1000, 1150, 1300, 1316);
        context.setZoomLevel.mockClear();
        context.render({ viewMode: 'grouped', zoomLevel: 1.2 });
        context.click(a, cardA);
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

        it('should end at the zoom the selection started at', () => {
            context.setZoomLevel.mock.calls[2][0].should.be.closeTo(1, 1e-9);
        });

        it('should deselect the card', () => {
            (context.result.selectedItem === null).should.equal(true);
        });

        it('should stop zooming and restore smooth scrolling', () => {
            context.result.isZooming.should.equal(false);
            context.scrollBehavior.should.equal('');
        });

        it('should return exactly to where the selection started', () => {
            context.container.scrollLeft.should.equal(100);
            context.container.scrollTop.should.equal(50);
        });

        it('should not schedule more frames', () => {
            context.frames.size.should.equal(0);
        });
    });
});
