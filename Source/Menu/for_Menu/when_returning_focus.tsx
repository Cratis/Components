// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { useState } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Menu } from '../Menu';
import { MenuItem } from '../MenuItem';
import { click, items, openMenu, panel, renderMenu, unmount, type MenuInTheDom } from './given/a_menu_in_the_dom';

describe('when returning focus', () => {
    describe('after choosing an item that moves focus elsewhere', () => {
        let menu: MenuInTheDom;
        let elsewhere: HTMLButtonElement;

        beforeEach(async () => {
            elsewhere = document.createElement('button');
            document.body.appendChild(elsewhere);
            menu = await renderMenu({ children: () => <MenuItem onSelect={() => elsewhere.focus()}>Open dialog</MenuItem> });
            await openMenu(menu);
            await click(items()[0]);
        });

        afterEach(async () => {
            elsewhere.remove();
            await unmount(menu);
        });

        it('should close the menu', () => (panel() === null).should.equal(true));
        it('should leave focus where the item put it', () => (document.activeElement === elsewhere).should.equal(true));
    });

    describe('after a close the host ignored', () => {
        let container: HTMLDivElement;
        let root: ReturnType<typeof createRoot>;
        let acceptClose: { value: boolean };

        const Host = () => {
            const [open, setOpen] = useState(true);
            return (
                <Menu
                    label='Controlled'
                    open={open}
                    onOpenChange={next => { if (next || acceptClose.value) setOpen(next); }}
                    trigger={props => <button type='button' data-testid='trigger' {...props}>Actions</button>}
                >
                    {close => (
                        <>
                            <button type='button' data-testid='quiet' onClick={() => close(false)}>Quiet</button>
                            <button type='button' data-testid='loud' onClick={() => close()}>Loud</button>
                        </>
                    )}
                </Menu>
            );
        };

        beforeEach(async () => {
            acceptClose = { value: false };
            container = document.createElement('div');
            document.body.appendChild(container);
            root = createRoot(container);
            await act(async () => root.render(<Host />));
        });

        afterEach(async () => {
            await act(async () => root.unmount());
            container.remove();
        });

        it('should still return focus on the next close that asks for it', async () => {
            await click(document.body.querySelector('[data-testid="quiet"]')!);
            (panel() === null).should.equal(false);
            acceptClose.value = true;
            await click(document.body.querySelector('[data-testid="loud"]')!);
            (panel() === null).should.equal(true);
            (document.activeElement === container.querySelector('[data-testid="trigger"]')).should.equal(true);
        });
    });
});
