// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { button, dispatch, press, renderToolbar, unmount, type FloatingToolbarInTheDom } from './given/a_floating_toolbar_in_the_dom';

describe('when isolating events from the page', () => {
    let rendered: FloatingToolbarInTheDom;

    beforeEach(async () => { rendered = await renderToolbar(); });
    afterEach(async () => unmount(rendered));

    for (const type of ['pointerdown', 'mousedown', 'click', 'dblclick']) {
        it(`should not let a ${type} on a button reach the page`, async () => {
            await dispatch(button('copy'), type);
            rendered.received.should.deep.equal([]);
        });
    }

    for (const key of ['ArrowRight', 'Enter', ' ']) {
        it(`should not let ${JSON.stringify(key)} reach the page`, async () => {
            button('copy').focus();
            await press(button('copy'), key);
            rendered.received.should.deep.equal([]);
        });
    }

    it('should let Escape reach the page so the host can deselect', async () => {
        await press(button('copy'), 'Escape');
        rendered.received.should.include('react:keydown:Escape');
    });
});
