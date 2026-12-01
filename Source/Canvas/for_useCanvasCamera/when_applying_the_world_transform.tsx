// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_canvas_camera } from './given/a_canvas_camera';

describe('when applying the world transform at rest above 100%', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera();
        await context.mount();
        context.camera.applyWorldTransform();
    });

    afterEach(async () => context.dispose());

    it('should position the world at the pan', () => context.worldPositions.should.deep.equal([[10, 20]]));
    it('should scale the world to the zoom', () => context.worldScales.should.deep.equal([2]));
    it('should translate the overlay by the pan', () => context.overlay.style.transform.should.equal('translate(10px, 20px)'));
    it('should zoom the zoom layer with css zoom', () => context.zoomLayer.style.zoom.should.equal('2'));
    it('should not scale the zoom layer with a transform', () => context.zoomLayer.style.transform.should.equal(''));
    it('should report the zoom and pan', () => context.transformChanges.should.deep.equal([{ zoom: 2, pan: { x: 10, y: 20 } }]));
    it('should report the live pan', () => context.transformChanges[0].pan.should.equal(context.panRef.current));
    it('should write the world, report the change and announce the frame, in that order', () =>
        context.calls.should.deep.equal(['world.position', 'world.scale', 'transformChange', 'transformActivity']));
});

describe('when applying the world transform at or below 100%', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera();
        await context.mount();
        context.zoomRef.current = 0.5;
        context.camera.applyWorldTransform();
    });

    afterEach(async () => context.dispose());

    it('should scale the zoom layer with a transform', () => context.zoomLayer.style.transform.should.equal('scale(0.5)'));
    it('should anchor the zoom layer scale at its origin', () => context.zoomLayer.style.transformOrigin.should.equal('0 0'));
    it('should not use css zoom on the zoom layer', () => context.zoomLayer.style.zoom.should.equal(''));
});

describe('when applying the world transform without a world', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera(['world']);
        await context.mount();
        context.camera.applyWorldTransform();
    });

    afterEach(async () => context.dispose());

    it('should not translate the overlay', () => context.overlay.style.transform.should.equal(''));
    it('should not zoom the zoom layer', () => context.zoomLayer.style.zoom.should.equal(''));
    it('should not report or announce anything', () => context.calls.should.deep.equal([]));
});

describe('when applying the world transform without an overlay or zoom layer', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera(['overlay', 'zoomLayer']);
        await context.mount();
        context.camera.applyWorldTransform();
    });

    afterEach(async () => context.dispose());

    it('should leave the detached overlay alone', () => context.overlay.style.transform.should.equal(''));
    it('should leave the detached zoom layer alone', () => context.zoomLayer.style.zoom.should.equal(''));
    it('should still write the world, report the change and announce the frame', () =>
        context.calls.should.deep.equal(['world.position', 'world.scale', 'transformChange', 'transformActivity']));
});
