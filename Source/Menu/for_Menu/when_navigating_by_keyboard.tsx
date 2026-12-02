// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { items, openMenu, panel, press, renderMenu, unmount, type MenuInTheDom } from './given/a_menu_in_the_dom';

// The default menu holds First, a disabled item, Second and Third, so three items are navigable.
describe('when navigating by keyboard', () => {
    let menu: MenuInTheDom;
    const focusedLabel = () => document.activeElement?.textContent;

    beforeEach(async () => {
        menu = await renderMenu();
        await openMenu(menu);
    });

    afterEach(async () => unmount(menu));

    const cases: Array<[string, string[], string]> = [
        ['ArrowDown once', ['ArrowDown'], 'Second'],
        ['ArrowDown past the disabled item twice', ['ArrowDown', 'ArrowDown'], 'Third'],
        ['ArrowDown past the last item', ['ArrowDown', 'ArrowDown', 'ArrowDown'], 'First'],
        ['ArrowUp from the first item', ['ArrowUp'], 'Third'],
        ['End', ['End'], 'Third'],
        ['Home after End', ['End', 'Home'], 'First'],
    ];

    it('should start on the first enabled item', () => focusedLabel()!.should.equal('First'));

    for (const [name, keys, expected] of cases) {
        it(`should focus ${expected} after ${name}`, async () => {
            for (const key of keys) await press(document.activeElement!, key);
            focusedLabel()!.should.equal(expected);
        });
    }

    it('should close and return focus to the trigger on Tab', async () => {
        await press(document.activeElement!, 'Tab');
        (panel() === null).should.equal(true);
        (document.activeElement === menu.trigger()).should.equal(true);
    });

    it('should not offer the disabled item to navigation', () => items().filter(item => !(item as HTMLButtonElement).disabled).length.should.equal(3));
});

describe('when navigating a menu holding a form', () => {
    let menu: MenuInTheDom;

    beforeEach(async () => {
        menu = await renderMenu({
            role: 'dialog',
            children: () => <form><input aria-label='Name' /><button type='submit'>Save</button></form>,
        });
        await openMenu(menu);
    });

    afterEach(async () => unmount(menu));

    it('should leave arrow keys to the content', async () => {
        const input = panel()!.querySelector('input')!;
        await press(input, 'ArrowDown');
        (document.activeElement === input).should.equal(true);
    });

    it('should cycle Tab from the last element to the first', async () => {
        const save = panel()!.querySelector('button')!;
        save.focus();
        await press(save, 'Tab');
        (document.activeElement === panel()!.querySelector('input')).should.equal(true);
    });

    it('should cycle Shift+Tab from the first element to the last', async () => {
        const input = panel()!.querySelector('input')!;
        await press(input, 'Tab', { shiftKey: true });
        (document.activeElement === panel()!.querySelector('button')).should.equal(true);
    });
});
