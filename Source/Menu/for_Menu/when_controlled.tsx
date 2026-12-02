// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { click, openMenu, panel, renderMenu, unmount, type MenuInTheDom } from './given/a_menu_in_the_dom';

describe('when controlled', () => {
    let menu: MenuInTheDom;

    beforeEach(async () => {
        menu = await renderMenu({ controlled: true });
    });

    afterEach(async () => unmount(menu));

    it('should open when the host accepts the request', async () => {
        await openMenu(menu);
        (panel() === null).should.equal(false);
        menu.openChanges.should.deep.equal([true]);
    });

    it('should report the close request', async () => {
        await openMenu(menu);
        await click(menu.trigger());
        menu.openChanges.should.deep.equal([true, false]);
        (panel() === null).should.equal(true);
    });
});

describe('when controlled by a host that ignores requests', () => {
    let menu: MenuInTheDom;

    beforeEach(async () => {
        menu = await renderMenu({ open: false });
    });

    afterEach(async () => unmount(menu));

    it('should stay closed and report the request', async () => {
        await openMenu(menu);
        (panel() === null).should.equal(true);
        menu.openChanges.should.deep.equal([true]);
    });
});

describe('when uncontrolled', () => {
    let menu: MenuInTheDom;

    beforeEach(async () => {
        menu = await renderMenu();
        await act(async () => undefined);
    });

    afterEach(async () => unmount(menu));

    it('should open itself and still report the change', async () => {
        await openMenu(menu);
        (panel() === null).should.equal(false);
        menu.openChanges.should.deep.equal([true]);
    });
});
