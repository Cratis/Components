// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { button, click, renderToolbar, unmount, type FloatingToolbarInTheDom } from './given/a_floating_toolbar_in_the_dom';

describe('when clicking an action', () => {
    let rendered: FloatingToolbarInTheDom;

    beforeEach(async () => { rendered = await renderToolbar(); });
    afterEach(async () => unmount(rendered));

    it('should call its handler once', async () => {
        await click(button('copy'));
        rendered.pressed.should.deep.equal(['copy']);
    });

    it('should not call the handler of a disabled action', async () => {
        await click(button('locked'));
        rendered.pressed.should.deep.equal([]);
    });
});
