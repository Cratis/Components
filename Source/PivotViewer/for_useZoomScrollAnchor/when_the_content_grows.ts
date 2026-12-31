// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_zoomable_viewport } from './given/a_zoomable_viewport';

let context: a_zoomable_viewport;

beforeEach(() => {
    context = new a_zoomable_viewport();
});
afterEach(() => context.dispose());

describe('when the content grows without zooming', () => {
    beforeEach(() => {
        context.render({ zoomLevel: 1, width: 400, height: 1000, content: {} });
        context.viewport.scrollTop = 200;
        context.render({ zoomLevel: 1, width: 400, height: 3000, content: {} });
    });

    it('should not move the viewport', () => {
        context.viewport.scrollTop.should.equal(200);
    });
});

describe('when the content grows after a zoom that did not resize it', () => {
    const content = {};

    beforeEach(() => {
        context.render({ zoomLevel: 1, width: 400, height: 1000, content });
        context.viewport.scrollTop = 200;
        context.render({ zoomLevel: 1.2, width: 400, height: 1000, content });
        context.render({ zoomLevel: 1.2, width: 400, height: 3000, content: {} });
    });

    it('should not move the viewport', () => {
        context.viewport.scrollTop.should.equal(200);
    });
});
