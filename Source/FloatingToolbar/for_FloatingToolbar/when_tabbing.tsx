// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { button, press, renderToolbar, unmount, type FloatingToolbarInTheDom } from './given/a_floating_toolbar_in_the_dom';
import { act } from 'react';

const proxyOf = (host: HTMLElement) => host.querySelector<HTMLElement>('.cratis-floating-toolbar__proxy')!;

// The toolbar is portaled to the end of the document, so Tab order is bridged through a stand-in in the host.
describe('when tabbing', () => {
    let rendered: FloatingToolbarInTheDom;

    beforeEach(async () => { rendered = await renderToolbar(); });
    afterEach(async () => unmount(rendered));

    it('should reach the toolbar from the host', async () => {
        rendered.before().focus();
        await act(async () => proxyOf(rendered.host()).focus());
        (document.activeElement as HTMLElement).getAttribute('data-action-id')!.should.equal('copy');
    });

    it('should leave the toolbar forwards to the control after the host', async () => {
        await act(async () => button('delete').focus());
        await press(document.activeElement!, 'Tab');
        (document.activeElement === rendered.after()).should.equal(true);
    });

    it('should leave the toolbar backwards to the control before the host', async () => {
        await act(async () => button('copy').focus());
        await press(document.activeElement!, 'Tab', { shiftKey: true });
        (document.activeElement === rendered.before()).should.equal(true);
    });

    it('should leave forwards from a middle action to the control after the host', async () => {
        await act(async () => button('pin').focus());
        await press(document.activeElement!, 'Tab');
        (document.activeElement === rendered.after()).should.equal(true);
    });

    it('should leave backwards from a middle action to the control before the host', async () => {
        await act(async () => button('pin').focus());
        await press(document.activeElement!, 'Tab', { shiftKey: true });
        (document.activeElement === rendered.before()).should.equal(true);
    });
});
