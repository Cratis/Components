// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { button, renderToolbar, unmount, type FloatingToolbarInTheDom } from './given/a_floating_toolbar_in_the_dom';

describe('when exposing toggle state', () => {
    let rendered: FloatingToolbarInTheDom;

    beforeEach(async () => { rendered = await renderToolbar(); });
    afterEach(async () => unmount(rendered));

    const cases: Array<[string, string, string | null]> = [
        ['an active action', 'yellow', 'true'],
        ['an inactive toggle', 'pin', 'false'],
        ['a plain action', 'copy', null],
    ];

    for (const [name, id, expected] of cases) {
        it(`should expose ${name} as aria-pressed ${expected}`, () => {
            (button(id).getAttribute('aria-pressed') === expected).should.equal(true);
        });
    }
});
