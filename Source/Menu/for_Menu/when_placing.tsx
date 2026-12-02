// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { openMenu, panel, renderMenu, unmount, type MenuInTheDom } from './given/a_menu_in_the_dom';

const rectOf = (left: number, top: number, width: number, height: number): DOMRect =>
    ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) });

describe('when placing', () => {
    let menu: MenuInTheDom;
    let original: typeof Element.prototype.getBoundingClientRect;

    const mockLayout = (trigger: DOMRect) => {
        original = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function getRect(this: Element) {
            if (this.hasAttribute('data-testid') && this.getAttribute('data-testid') === 'trigger') return trigger;
            if (this.getAttribute('data-cratis-component') === 'Menu') return rectOf(0, 0, 200, 100);
            return original.call(this);
        };
    };

    afterEach(async () => {
        Element.prototype.getBoundingClientRect = original;
        await unmount(menu);
    });

    // The jsdom window is 1024 by 768.
    it('should open below the trigger when it fits', async () => {
        mockLayout(rectOf(100, 100, 80, 30));
        menu = await renderMenu();
        await openMenu(menu);
        panel()!.dataset.placement!.should.equal('below');
        panel()!.style.top.should.equal('134px');
        panel()!.style.left.should.equal('100px');
    });

    it('should flip above the trigger when it does not fit below', async () => {
        mockLayout(rectOf(100, 720, 80, 30));
        menu = await renderMenu();
        await openMenu(menu);
        panel()!.dataset.placement!.should.equal('above');
        panel()!.style.top.should.equal('616px');
    });

    it('should align the panel end with the trigger end', async () => {
        mockLayout(rectOf(500, 100, 80, 30));
        menu = await renderMenu({ align: 'end' });
        await openMenu(menu);
        panel()!.style.left.should.equal('380px');
    });

    it('should open beside the trigger on the right side', async () => {
        mockLayout(rectOf(100, 100, 80, 30));
        menu = await renderMenu({ side: 'right' });
        await openMenu(menu);
        panel()!.style.left.should.equal('184px');
        panel()!.style.top.should.equal('100px');
    });

    it('should open beside the trigger and line its bottom edge up on the right side with end alignment', async () => {
        mockLayout(rectOf(100, 400, 80, 30));
        menu = await renderMenu({ side: 'right', align: 'end' });
        await openMenu(menu);
        panel()!.style.left.should.equal('184px');
        panel()!.style.top.should.equal('330px');
    });

    it('should stay inside the viewport when the trigger is at the right edge', async () => {
        mockLayout(rectOf(980, 100, 40, 30));
        menu = await renderMenu();
        await openMenu(menu);
        panel()!.style.left.should.equal('816px');
    });

    it('should apply the requested width', async () => {
        mockLayout(rectOf(100, 100, 80, 30));
        menu = await renderMenu({ width: 260 });
        await openMenu(menu);
        panel()!.style.width.should.equal('260px');
    });
});
