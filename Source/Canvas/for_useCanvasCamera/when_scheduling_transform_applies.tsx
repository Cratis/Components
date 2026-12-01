// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_canvas_camera } from './given/a_canvas_camera';

describe('when scheduling several transform applies within one frame', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera();
        await context.mount();
        context.camera.scheduleTransformApply();
        context.camera.scheduleTransformApply();
        context.camera.scheduleTransformApply();
    });

    afterEach(async () => context.dispose());

    it('should request a single animation frame', () => context.frames.size.should.equal(1));
    it('should not apply anything before the frame', () => context.calls.should.deep.equal([]));

    it('should apply the transform, refresh the minimap and render once on the frame', () => {
        context.runFrames();
        context.calls.should.deep.equal(['world.position', 'world.scale', 'transformChange', 'transformActivity', 'minimap', 'render']);
    });
});

describe('when scheduling a transform apply after the previous frame ran', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera();
        await context.mount();
        context.camera.scheduleTransformApply();
        context.runFrames();
        context.calls.length = 0;
        context.camera.scheduleTransformApply();
    });

    afterEach(async () => context.dispose());

    it('should request a new animation frame', () => context.frames.size.should.equal(1));

    it('should apply again on the new frame', () => {
        context.runFrames();
        context.calls.should.deep.equal(['world.position', 'world.scale', 'transformChange', 'transformActivity', 'minimap', 'render']);
    });
});
