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

describe('when zooming and the layout follows in the same render', () => {
    const content = {};

    beforeEach(() => {
        context.render({ zoomLevel: 1, width: 400, height: 1000, content });
        context.viewport.scrollTop = 200;
        context.render({ zoomLevel: 2, width: 800, height: 2000, content });
    });

    it('should keep the vertical centre in place', () => {
        context.viewport.scrollTop.should.equal(550);
    });

    it('should keep the horizontal centre in place', () => {
        context.viewport.scrollLeft.should.equal(200);
    });
});

describe('when zooming and the layout follows a render later', () => {
    const content = {};

    beforeEach(() => {
        context.render({ zoomLevel: 1, width: 400, height: 1000, content });
        context.viewport.scrollTop = 200;
        context.render({ zoomLevel: 2, width: 400, height: 1000, content });
        context.render({ zoomLevel: 2, width: 800, height: 2000, content });
    });

    it('should keep the centre in place', () => {
        context.viewport.scrollTop.should.equal(550);
    });
});
