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

describe('when zooming and the spacer is resized later without a render', () => {
    const content = {};

    beforeEach(() => {
        context.render({ zoomLevel: 1, width: 400, height: 1000, content });
        context.viewport.scrollTop = 200;
        context.render({ zoomLevel: 2, width: 400, height: 1000, content });
        context.resizeSpacerDirectly(800, 2000);
        context.resizeSpacerDirectly(800, 3000);
    });

    it('should keep the centre in place once', () => {
        context.viewport.scrollTop.should.equal(550);
    });
});
