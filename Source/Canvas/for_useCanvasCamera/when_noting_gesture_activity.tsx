// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { canvasGesture } from '../canvasGesture';
import { GESTURE_SETTLE_MS } from '../canvasGestureTuning';
import { a_canvas_camera } from './given/a_canvas_camera';

const settledApply = ['world.position', 'world.scale', 'transformChange', 'transformActivity'];

describe('when noting gesture activity', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        context = new a_canvas_camera();
        await context.mount();
        context.camera.noteGestureActivity();
        context.camera.applyWorldTransform();
    });

    afterEach(async () => {
        await context.dispose();
        vi.useRealTimers();
    });

    it('should mark the gesture active', () => canvasGesture.isActive.should.be.true);
    it('should announce the gesture before any transform', () => context.calls[0].should.equal('gesture:true'));
    it('should keep the zoom layer on the composited transform path above 100%', () => context.zoomLayer.style.transform.should.equal('scale(2)'));
    it('should not use css zoom mid gesture', () => context.zoomLayer.style.zoom.should.equal(''));
});

describe('when the gesture settles', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        context = new a_canvas_camera();
        await context.mount();
        context.camera.noteGestureActivity();
        vi.advanceTimersByTime(GESTURE_SETTLE_MS);
    });

    afterEach(async () => {
        await context.dispose();
        vi.useRealTimers();
    });

    it('should mark the gesture settled', () => canvasGesture.isActive.should.be.false);
    it('should restore the crisp css zoom resting state', () => context.zoomLayer.style.zoom.should.equal('2'));
    it('should drop the composited transform', () => context.zoomLayer.style.transform.should.equal(''));
    it('should re-apply the transform before announcing the settle', () =>
        context.calls.should.deep.equal(['gesture:true', ...settledApply, 'gesture:false']));
});

describe('when gesture activity continues before it settles', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        context = new a_canvas_camera();
        await context.mount();
        context.camera.noteGestureActivity();
        vi.advanceTimersByTime(GESTURE_SETTLE_MS - 1);
        context.camera.noteGestureActivity();
        vi.advanceTimersByTime(GESTURE_SETTLE_MS - 1);
    });

    afterEach(async () => {
        await context.dispose();
        vi.useRealTimers();
    });

    it('should keep the gesture active', () => canvasGesture.isActive.should.be.true);
    it('should announce the gesture only once and not settle yet', () => context.calls.should.deep.equal(['gesture:true']));

    it('should settle once the latest activity has been quiet for the settle time', () => {
        vi.advanceTimersByTime(1);
        context.calls.should.deep.equal(['gesture:true', ...settledApply, 'gesture:false']);
    });
});

describe('when unmounting mid gesture', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        context = new a_canvas_camera();
        await context.mount();
        context.camera.noteGestureActivity();
        await context.unmount();
        vi.advanceTimersByTime(GESTURE_SETTLE_MS);
    });

    afterEach(async () => {
        await context.dispose();
        vi.useRealTimers();
    });

    it('should mark the gesture settled', () => canvasGesture.isActive.should.be.false);
    it('should cancel the pending settle', () => context.calls.should.deep.equal(['gesture:true', 'gesture:false']));
});
