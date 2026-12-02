// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_selected_item_hook } from './given/a_selected_item_hook';

const a = { id: 'a' };
const b = { id: 'b' };

let context: a_selected_item_hook;
let cardA: Element;
let cardB: Element;

beforeEach(() => {
    context = new a_selected_item_hook();
    cardA = context.addCard('a', 800, 500);
    cardB = context.addCard('b', 1500, 900);
    context.scrollPositionIs(100, 50);
});
afterEach(() => context.unmount());

describe('when selecting a card without a container', () => {
    beforeEach(() => {
        context.render({ withoutContainer: true });
        context.click(a, cardA);
    });

    it('should not select it', () => {
        (context.result.selectedItem === null).should.equal(true);
    });
});

describe('when clicking outside any card', () => {
    beforeEach(() => {
        context.render();
        context.click(a, context.container);
    });

    it('should not select anything', () => {
        (context.result.selectedItem === null).should.equal(true);
        context.scrollTo.mock.calls.length.should.equal(0);
    });
});

describe('when selecting the first card in the collection view', () => {
    beforeEach(() => {
        context.render({ viewMode: 'collection' });
        context.click(a, cardA);
    });

    it('should select it', () => {
        (context.result.selectedItem === a).should.equal(true);
    });

    it('should smoothly center it in the whole viewport', () => {
        context.scrollTo.mock.calls.should.deep.equal([[{ left: 350, top: 225, behavior: 'smooth' }]]);
    });

    it('should not zoom', () => {
        context.result.isZooming.should.equal(false);
        context.frames.size.should.equal(0);
    });
});

describe('when selecting a card whose id needs escaping in a selector', () => {
    const quoted = { id: 'q"x\\y' };

    beforeEach(() => {
        const card = context.addCard('q"x\\y', 1500, 900);
        context.render({ viewMode: 'collection' });
        context.click(quoted, card);
    });

    it('should still find and center it', () => {
        context.scrollTo.mock.calls.should.deep.equal([[{ left: 1050, top: 625, behavior: 'smooth' }]]);
    });
});

describe('when selecting the first card in the grouped view', () => {
    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 1 });
        context.click(a, cardA);
    });

    it('should select it', () => {
        (context.result.selectedItem === a).should.equal(true);
    });

    it('should start zooming in without smooth scrolling', () => {
        context.result.isZooming.should.equal(true);
        context.scrollBehavior.should.equal('auto');
        context.frames.size.should.equal(1);
    });

    describe('and the first frame runs', () => {
        beforeEach(() => context.runFrame(1000));

        it('should keep the card where it was', () => {
            context.setZoomLevel.mock.calls.should.deep.equal([[1]]);
            context.container.scrollLeft.should.equal(100);
            context.container.scrollTop.should.equal(50);
        });
    });

    describe('and half the animation has passed', () => {
        beforeEach(() => context.runFrames(1000, 1150));

        it('should ease the zoom towards the selection zoom', () => {
            context.setZoomLevel.mock.calls[1][0].should.be.closeTo(1.175, 1e-9);
        });

        it('should move the card towards the center of the space beside the detail panel', () => {
            context.container.scrollLeft.should.be.closeTo(625, 1e-9);
            context.container.scrollTop.should.be.closeTo(290.625, 1e-9);
        });

        it('should still be zooming', () => {
            context.result.isZooming.should.equal(true);
        });
    });

    describe('and the animation has completed', () => {
        beforeEach(() => context.runFrames(1000, 1150, 1300));

        it('should end at the selection zoom', () => {
            context.setZoomLevel.mock.calls[2][0].should.be.closeTo(1.2, 1e-9);
        });

        it('should place the card at the center of the space beside the detail panel', () => {
            context.container.scrollLeft.should.be.closeTo(700, 1e-9);
            context.container.scrollTop.should.be.closeTo(325, 1e-9);
        });

        it('should stop zooming and restore smooth scrolling', () => {
            context.result.isZooming.should.equal(false);
            context.scrollBehavior.should.equal('');
        });

        it('should schedule one more frame to center the card', () => {
            context.frames.size.should.equal(1);
            context.scrollTo.mock.calls.length.should.equal(0);
        });

        describe('and the centering frame runs', () => {
            beforeEach(() => context.runFrame(1316));

            it('should smoothly center the card beside the detail panel', () => {
                context.scrollTo.mock.calls.length.should.equal(1);
                const [{ left, top, behavior }] = context.scrollTo.mock.calls[0];
                left.should.be.closeTo(700, 1e-9);
                top.should.be.closeTo(325, 1e-9);
                behavior.should.equal('smooth');
            });
        });
    });
});

describe('when selecting the first card in the grouped view at the maximum zoom', () => {
    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 3 });
        context.click(a, cardA);
    });

    it('should not zoom', () => {
        context.result.isZooming.should.equal(false);
        context.frames.size.should.equal(0);
        context.setZoomLevel.mock.calls.length.should.equal(0);
    });

    it('should smoothly center the card beside the detail panel', () => {
        context.scrollTo.mock.calls.should.deep.equal([[{ left: 540, top: 225, behavior: 'smooth' }]]);
    });
});

describe('when selecting the first card in the grouped view and it is not rendered', () => {
    const missing = { id: 'missing' };

    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 1 });
        context.click(missing, cardA);
    });

    it('should select it', () => {
        (context.result.selectedItem === missing).should.equal(true);
    });

    it('should neither zoom nor scroll', () => {
        context.result.isZooming.should.equal(false);
        context.frames.size.should.equal(0);
        context.scrollTo.mock.calls.length.should.equal(0);
    });
});

describe.each([
    { viewMode: 'collection' as const, zoomLevel: 1, left: 1050 },
    { viewMode: 'grouped' as const, zoomLevel: 3, left: 1240 },
])('when selecting another card in the $viewMode view', ({ viewMode, zoomLevel, left }) => {
    beforeEach(() => {
        context.render({ viewMode, zoomLevel });
        context.click(a, cardA);
        context.scrollPositionIs(10, 20);
        context.click(b, cardB);
    });

    it('should select the other card', () => {
        (context.result.selectedItem === b).should.equal(true);
    });

    it('should smoothly center the other card', () => {
        context.scrollTo.mock.calls[1].should.deep.equal([{ left, top: 625, behavior: 'smooth' }]);
    });

    describe('and that card is clicked again', () => {
        beforeEach(() => context.click(b, cardB));

        it('should return to where the first selection started', () => {
            context.scrollTo.mock.calls[2].should.deep.equal([{ left: 100, top: 50, behavior: 'smooth' }]);
        });
    });
});
