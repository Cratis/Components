// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { click, items, openMenu, panel, renderMenu, unmount, type MenuInTheDom } from './given/a_menu_in_the_dom';
import { MenuItem } from '../MenuItem';

describe('when choosing an item', () => {
    let menu: MenuInTheDom;
    let selected: string[];

    beforeEach(async () => {
        selected = [];
        menu = await renderMenu({
            children: () => (
                <>
                    <MenuItem onSelect={() => selected.push('enabled')}>Enabled</MenuItem>
                    <MenuItem disabled onSelect={() => selected.push('disabled')}>Disabled</MenuItem>
                </>
            ),
        });
        await openMenu(menu);
    });

    afterEach(async () => unmount(menu));

    describe('that is enabled', () => {
        beforeEach(async () => click(items()[0]));

        it('should report the selection', () => selected.should.deep.equal(['enabled']));
        it('should close the menu', () => (panel() === null).should.equal(true));
        it('should return focus to the trigger', () => (document.activeElement === menu.trigger()).should.equal(true));
    });

    describe('that is disabled', () => {
        beforeEach(async () => click(document.body.querySelector('[role="menuitem"]:disabled')!));

        it('should not report a selection', () => selected.should.deep.equal([]));
        it('should leave the menu open', () => (panel() === null).should.equal(false));
    });
});
