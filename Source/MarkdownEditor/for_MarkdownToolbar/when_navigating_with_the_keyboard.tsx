// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { MarkdownFormat } from '../MarkdownFormat';
import { a_toolbar_in_the_dom } from './given/a_toolbar_in_the_dom';

describe('when navigating with the keyboard', () => {
    let context: a_toolbar_in_the_dom;

    beforeEach(async () => {
        context = new a_toolbar_in_the_dom();
        await context.mount();
    });

    afterEach(async () => context.unmount());

    it.each([
        { keys: ['ArrowRight'], focused: 1 },
        { keys: ['ArrowRight', 'ArrowRight', 'ArrowRight'], focused: 0 },
        { keys: ['ArrowLeft'], focused: 2 },
        { keys: ['ArrowLeft', 'ArrowLeft'], focused: 1 },
        { keys: ['End'], focused: 2 },
        { keys: ['End', 'Home'], focused: 0 },
        { keys: ['End', 'ArrowRight'], focused: 0 },
    ])('should move focus and the tab stop to button $focused after $keys', async ({ keys, focused }) => {
        for (const key of keys) await context.press(key);
        context.focusedIndex.should.equal(focused);
        context.tabStops.indexOf(0).should.equal(focused);
    });

    it('should claim a navigation key', async () => (await context.press('ArrowRight')).defaultPrevented.should.be.true);
    it('should leave other keys alone', async () => (await context.press('a')).defaultPrevented.should.be.false);

    it('should not move for other keys', async () => {
        await context.press('ArrowDown');
        context.tabStops.should.deep.equal([0, -1, -1]);
    });
});

describe('when focusing a button directly', () => {
    let context: a_toolbar_in_the_dom;

    beforeEach(async () => {
        context = new a_toolbar_in_the_dom();
        await context.mount();
        await context.focus(2);
    });

    afterEach(async () => context.unmount());

    it('should make it the tab stop', () => context.tabStops.should.deep.equal([-1, -1, 0]));

    it('should navigate from it', async () => {
        await context.press('ArrowLeft');
        context.focusedIndex.should.equal(1);
    });
});

describe('when the focused button goes away', () => {
    let context: a_toolbar_in_the_dom;

    beforeEach(async () => {
        context = new a_toolbar_in_the_dom();
        await context.mount();
        await context.press('End');
        await context.update({ formats: [[MarkdownFormat.Bold, MarkdownFormat.Italic]] });
    });

    afterEach(async () => context.unmount());

    it('should make the last button the tab stop', () => context.tabStops.should.deep.equal([-1, 0]));

    it('should navigate from the last button', async () => {
        await context.press('ArrowLeft');
        context.focusedIndex.should.equal(0);
    });
});

describe('when navigating an empty toolbar', () => {
    let context: a_toolbar_in_the_dom;

    beforeEach(async () => {
        context = new a_toolbar_in_the_dom();
        await context.mount({ formats: [[]] });
    });

    afterEach(async () => context.unmount());

    it('should leave navigation keys alone', async () => (await context.press('Home')).defaultPrevented.should.be.false);
});
