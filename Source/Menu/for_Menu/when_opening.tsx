// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { click, items, openMenu, panel, renderMenu, unmount, type MenuInTheDom } from './given/a_menu_in_the_dom';

describe('when opening', () => {
    let menu: MenuInTheDom;

    afterEach(async () => unmount(menu));

    describe('a menu', () => {
        beforeEach(async () => {
            menu = await renderMenu();
        });

        it('should start closed', () => {
            (panel() === null).should.equal(true);
            menu.trigger().getAttribute('aria-expanded')!.should.equal('false');
        });

        describe('by clicking the trigger', () => {
            beforeEach(async () => openMenu(menu));

            it('should show a panel with the menu role named by the label', () => {
                panel()!.getAttribute('role')!.should.equal('menu');
                panel()!.getAttribute('aria-label')!.should.equal('Row actions');
            });

            it('should portal the panel out of the trigger container', () => menu.container.contains(panel()).should.equal(false));
            it('should announce a menu popup on the trigger', () => menu.trigger().getAttribute('aria-haspopup')!.should.equal('menu'));
            it('should mark the trigger expanded', () => menu.trigger().getAttribute('aria-expanded')!.should.equal('true'));
            it('should point the trigger at the panel', () => menu.trigger().getAttribute('aria-controls')!.should.equal(panel()!.id));
            it('should move focus to the first enabled item', () => (document.activeElement === items()[0]).should.equal(true));
            it('should close again when the trigger is clicked a second time', async () => {
                await click(menu.trigger());
                (panel() === null).should.equal(true);
            });
        });
    });

    describe('a menu holding a form', () => {
        beforeEach(async () => {
            menu = await renderMenu({
                role: 'dialog',
                children: () => <form><input aria-label='Name' /><button type='submit'>Save</button></form>,
            });
            await openMenu(menu);
        });

        it('should give the panel the dialog role', () => panel()!.getAttribute('role')!.should.equal('dialog'));
        it('should announce a dialog popup on the trigger', () => menu.trigger().getAttribute('aria-haspopup')!.should.equal('dialog'));
        it('should move focus to the first field', () => (document.activeElement === panel()!.querySelector('input')).should.equal(true));
    });
});
