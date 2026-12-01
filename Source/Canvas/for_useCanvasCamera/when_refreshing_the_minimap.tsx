// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_canvas_camera } from './given/a_canvas_camera';

describe('when refreshing the minimap', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera();
        await context.mount();
        context.camera.refreshMinimap();
    });

    afterEach(async () => context.dispose());

    it('should update the minimap with the pan, zoom and renderer size', () =>
        context.minimapUpdates.should.deep.equal([[{ x: 10, y: 20 }, 2, 800, 600]]));
    it('should hand the minimap the live pan', () => (context.minimapUpdates[0][0] as object).should.equal(context.panRef.current));
    it('should only update the minimap', () => context.calls.should.deep.equal(['minimap']));
});

describe('when refreshing the minimap before the application is ready', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera(['app']);
        await context.mount();
        context.camera.refreshMinimap();
    });

    afterEach(async () => context.dispose());

    it('should not update the minimap', () => context.minimapUpdates.should.deep.equal([]));
});

describe('when refreshing the minimap without a minimap', () => {
    let context: a_canvas_camera;

    beforeEach(async () => {
        context = new a_canvas_camera(['minimap']);
        await context.mount();
    });

    afterEach(async () => context.dispose());

    it('should do nothing', () => (() => context.camera.refreshMinimap()).should.not.throw());
});
