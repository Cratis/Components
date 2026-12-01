// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { canvasGesture } from '../canvasGesture';
import { a_canvas_camera } from './given/a_canvas_camera';

describe('when zooming towards a point', () => {
    let context: a_canvas_camera;
    let previousPan: { x: number; y: number };

    beforeEach(async () => {
        context = new a_canvas_camera();
        await context.mount(0.5, 4);
        previousPan = context.panRef.current;
        context.camera.zoomTowards(110, 220, 1.5);
    });

    afterEach(async () => context.dispose());

    it('should multiply the zoom by the factor', () => context.zoomRef.current.should.equal(3));
    it('should hold the world point under the focus still', () => context.panRef.current.should.deep.equal({ x: -40, y: -80 }));
    it('should replace the pan rather than mutate it', () => previousPan.should.deep.equal({ x: 10, y: 20 }));
    it('should mark the gesture active', () => canvasGesture.isActive.should.be.true);
    it('should request one transform frame', () => context.frames.size.should.equal(1));
    it('should not apply the transform before the frame', () => context.calls.should.deep.equal(['gesture:true']));

    it('should apply the new transform on the frame', () => {
        context.runFrames();
        context.worldPositions.should.deep.equal([[-40, -80]]);
    });
});

describe('when zooming towards a point past a zoom bound', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera();
        await context.mount(0.5, 4);
    });

    afterEach(async () => context.dispose());

    it.each([
        { factor: 10, bound: 4 },
        { factor: 0.01, bound: 0.5 },
    ])('should clamp a factor of $factor to $bound and keep the focused world point still', ({ factor, bound }) => {
        context.camera.zoomTowards(110, 220, factor);
        context.zoomRef.current.should.equal(bound);
        [(110 - context.panRef.current.x) / bound, (220 - context.panRef.current.y) / bound].should.deep.equal([50, 100]);
    });
});
