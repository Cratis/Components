// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { animateZoomAndScroll, type ZoomScrollAnimationParams } from '../utils/animations';

interface FakeElement {
    style: { scrollBehavior?: string; width?: string; height?: string };
    scrollLeft: number;
    scrollTop: number;
    scrollWidth: number;
    scrollHeight: number;
    clientWidth: number;
    clientHeight: number;
}

interface Frame {
    zoom: number;
    scrollLeft: number;
    scrollTop: number;
    spacerWidth?: string;
    spacerHeight?: string;
}

const linear = (t: number) => t;

let frames: Map<number, FrameRequestCallback>;
let nextFrame: number;
let cancelled: number[];

const container = (): FakeElement => ({
    style: {},
    scrollLeft: 40,
    scrollTop: 30,
    scrollWidth: 2000,
    scrollHeight: 1500,
    clientWidth: 400,
    clientHeight: 300,
});

const run = (params: Omit<ZoomScrollAnimationParams, 'container' | 'onUpdate'>, element = container(), spacer?: FakeElement) => {
    const recorded: Frame[] = [];
    let completed = 0;
    const cancel = animateZoomAndScroll({
        duration: 100,
        easing: linear,
        ...params,
        container: element as unknown as HTMLElement,
        spacer: spacer as unknown as HTMLElement | undefined,
        onUpdate: (zoom) => recorded.push({ zoom, scrollLeft: NaN, scrollTop: NaN }),
        onComplete: () => completed++,
    });
    const tick = (timestamp: number) => {
        const [id, callback] = [...frames.entries()][0];
        frames.delete(id);
        callback(timestamp);
        const frame = recorded[recorded.length - 1];
        frame.scrollLeft = element.scrollLeft;
        frame.scrollTop = element.scrollTop;
        if (spacer) {
            frame.spacerWidth = spacer.style.width;
            frame.spacerHeight = spacer.style.height;
        }
    };
    return { recorded, element, cancel, tick, completed: () => completed };
};

describe('when animating zoom and scroll', () => {
    beforeEach(() => {
        frames = new Map();
        nextFrame = 1;
        cancelled = [];
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            const id = nextFrame++;
            frames.set(id, callback);
            return id;
        });
        vi.stubGlobal('cancelAnimationFrame', (id: number) => cancelled.push(id));
    });

    afterEach(() => vi.unstubAllGlobals());

    describe('without a card to keep in view', () => {
        it('should interpolate the scroll position and finish at the target', () => {
            const animation = run({ startZoom: 1, targetZoom: 2, targetScrollLeft: 140, targetScrollTop: 230 });
            animation.element.style.scrollBehavior!.should.equal('auto');
            animation.tick(1000);
            animation.tick(1050);
            animation.tick(1100);
            animation.recorded.should.deep.equal([
                { zoom: 1, scrollLeft: 40, scrollTop: 30 },
                { zoom: 1.5, scrollLeft: 90, scrollTop: 130 },
                { zoom: 2, scrollLeft: 140, scrollTop: 230 },
            ]);
            animation.completed().should.equal(1);
            animation.element.style.scrollBehavior!.should.equal('');
            frames.size.should.equal(0);
        });
    });

    describe('with a card moving to a target position', () => {
        it('should keep the card tracked and size the spacer to the layout', () => {
            const spacer = container();
            const animation = run({
                startZoom: 1,
                targetZoom: 2,
                targetScrollLeft: 300,
                targetScrollTop: 200,
                cardPosition: { x: 100, y: 80, width: 50, height: 40 },
                targetCardPosition: { x: 200, y: 120, width: 50, height: 40 },
                getLayoutSizeAtZoom: () => ({ width: 600, height: 400 }),
            }, container(), spacer);
            animation.tick(0);
            animation.tick(50);
            animation.tick(100);
            animation.recorded.should.deep.equal([
                { zoom: 1, scrollLeft: 40, scrollTop: 30, spacerWidth: '600px', spacerHeight: '400px' },
                { zoom: 1.5, scrollLeft: 145, scrollTop: 105, spacerWidth: '900px', spacerHeight: '600px' },
                { zoom: 2, scrollLeft: 300, scrollTop: 200, spacerWidth: '1200px', spacerHeight: '800px' },
            ]);
        });
    });

    describe('with a card in a layout smaller than the viewport', () => {
        it('should clamp the scroll position while animating', () => {
            const animation = run({
                startZoom: 1,
                targetZoom: 2,
                targetScrollLeft: 300,
                targetScrollTop: 200,
                cardPosition: { x: 100, y: 80, width: 50, height: 40 },
                getLayoutSizeAtZoom: () => ({ width: 100, height: 100 }),
            });
            animation.tick(0);
            animation.tick(50);
            animation.recorded[1].should.deep.equal({ zoom: 1.5, scrollLeft: 0, scrollTop: 0 });
        });
    });

    describe('with a card whose position is looked up per zoom', () => {
        it('should follow the looked up position and fall back to the start position', () => {
            const animation = run({
                startZoom: 2,
                targetZoom: 1,
                targetScrollLeft: 20,
                targetScrollTop: 10,
                startScrollLeft: 500,
                startScrollTop: 400,
                cardPosition: { x: 300, y: 250, width: 60, height: 30 },
                getCardPositionAtZoom: (zoom) => (zoom > 1.5 ? null : { x: 310, y: 260, width: 60, height: 30 }),
            });
            animation.tick(0);
            animation.tick(25);
            animation.tick(75);
            animation.tick(100);
            animation.recorded.should.deep.equal([
                { zoom: 2, scrollLeft: 500, scrollTop: 400 },
                { zoom: 1.75, scrollLeft: 380, scrollTop: 302.5 },
                { zoom: 1.25, scrollLeft: 152.5, scrollTop: 120 },
                { zoom: 1, scrollLeft: 20, scrollTop: 10 },
            ]);
        });
    });

    describe('when cancelled while running', () => {
        it('should cancel the pending frame and restore the scroll behavior', () => {
            const animation = run({ startZoom: 1, targetZoom: 2, targetScrollLeft: 0, targetScrollTop: 0 });
            animation.tick(0);
            animation.cancel();
            cancelled.should.deep.equal([2]);
            animation.element.style.scrollBehavior!.should.equal('');
            animation.completed().should.equal(0);
        });
    });
});
