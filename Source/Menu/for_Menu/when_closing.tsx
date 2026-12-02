// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createPortal } from 'react-dom';
import { click, items, openMenu, panel, press, pressOutside, renderMenu, unmount, type MenuInTheDom } from './given/a_menu_in_the_dom';

describe('when closing', () => {
    let menu: MenuInTheDom;

    beforeEach(async () => {
        menu = await renderMenu({
            children: close => (
                <>
                    <button type='button' data-testid='close' onClick={() => close()}>Close</button>
                    <button type='button' data-testid='close-quietly' onClick={() => close(false)}>Close quietly</button>
                    {createPortal(<button type='button' data-testid='portaled'>Portaled</button>, document.body)}
                </>
            ),
        });
        await openMenu(menu);
    });

    afterEach(async () => unmount(menu));

    const action = (testId: string) => panel()!.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!;

    describe('with Escape', () => {
        beforeEach(async () => press(panel()!, 'Escape'));

        it('should remove the panel', () => (panel() === null).should.equal(true));
        it('should return focus to the trigger', () => (document.activeElement === menu.trigger()).should.equal(true));
        it('should report the close', () => menu.openChanges.should.deep.equal([true, false]));
    });

    describe('with the close action', () => {
        beforeEach(async () => click(action('close')));

        it('should remove the panel', () => (panel() === null).should.equal(true));
        it('should return focus to the trigger', () => (document.activeElement === menu.trigger()).should.equal(true));
    });

    describe('with the close action asked not to restore focus', () => {
        beforeEach(async () => {
            action('close-quietly').focus();
            await click(action('close-quietly'));
        });

        it('should remove the panel', () => (panel() === null).should.equal(true));
        it('should not move focus to the trigger', () => (document.activeElement === menu.trigger()).should.equal(false));
    });

    describe('by pressing outside', () => {
        beforeEach(async () => pressOutside(menu.outside()));

        it('should remove the panel', () => (panel() === null).should.equal(true));
        it('should not pull focus back to the trigger', () => (document.activeElement === menu.trigger()).should.equal(false));
    });

    describe('by pressing inside the panel', () => {
        beforeEach(async () => pressOutside(panel()!));

        it('should stay open', () => (panel() === null).should.equal(false));
    });

    describe('by pressing content the panel portals elsewhere', () => {
        beforeEach(async () => pressOutside(document.body.querySelector('[data-testid="portaled"]')!));

        it('should stay open', () => (panel() === null).should.equal(false));
    });

    describe('with Escape', () => {
        it('should not let the key reach a parent that also listens for Escape', async () => {
            const seen: string[] = [];
            const listener = (event: KeyboardEvent) => seen.push(event.key);
            document.addEventListener('keydown', listener);
            await press(panel()!, 'Escape');
            document.removeEventListener('keydown', listener);
            seen.should.deep.equal([]);
        });
    });

    it('should not offer items outside the panel', () => items().length.should.equal(0));
});
