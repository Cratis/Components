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

describe('when the first layout replaces the initial spacer', () => {
    const content = {};

    beforeEach(() => {
        context.render({ zoomLevel: 1, width: 400, height: 20, content: {} });
        context.render({ zoomLevel: 1, width: 400, height: 3000, content });
    });

    it('should leave the viewport at the start', () => {
        context.viewport.scrollTop.should.equal(0);
    });
});
