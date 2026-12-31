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

describe('when the viewport is narrowed', () => {
    const content = {};

    beforeEach(() => {
        context.render({ zoomLevel: 1, width: 400, height: 1000, content, viewportWidth: 400 });
        context.viewport.scrollTop = 200;
        context.render({ zoomLevel: 1, width: 200, height: 2000, content, viewportWidth: 200 });
    });

    it('should keep the place', () => {
        context.viewport.scrollTop.should.equal(550);
    });
});
