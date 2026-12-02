// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { Menu } from '../../Menu/Menu';
import { MenuItem } from '../../Menu/MenuItem';
import { button, click, dispatch, press, renderToolbar, unmount, type FloatingToolbarInTheDom } from './given/a_floating_toolbar_in_the_dom';

const menuPanel = () => document.body.querySelector('[data-cratis-component="Menu"]');

describe('when a menu is opened from the toolbar', () => {
    let rendered: FloatingToolbarInTheDom;
    const menuTrigger = () => document.body.querySelector<HTMLButtonElement>('[data-testid="more"]')!;

    beforeEach(async () => {
        rendered = await renderToolbar({
            children: (
                <Menu
                    label='More'
                    trigger={props => <button type='button' data-testid='more' {...props}>More</button>}
                >
                    {() => <MenuItem onSelect={() => undefined}>Archive</MenuItem>}
                </Menu>
            ),
        });
        await click(menuTrigger());
    });
    afterEach(async () => unmount(rendered));

    it('should open the menu', () => (menuPanel() === null).should.equal(false));

    it('should close the menu on a press on another action', async () => {
        await dispatch(button('copy'), 'pointerdown');
        await act(async () => new Promise(resolve => setTimeout(resolve, 0)));
        (menuPanel() === null).should.equal(true);
    });

    it('should let the menu trigger take part in arrow navigation', async () => {
        await act(async () => new Promise(resolve => setTimeout(resolve, 0)));
        button('delete').focus();
        await press(document.activeElement!, 'ArrowRight');
        (document.activeElement === menuTrigger()).should.equal(true);
    });
});
