// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_toolbar_in_the_dom } from './given/a_toolbar_in_the_dom';

describe('when rendering', () => {
    let context: a_toolbar_in_the_dom;

    beforeEach(async () => {
        context = new a_toolbar_in_the_dom();
        await context.mount();
    });

    afterEach(async () => context.unmount());

    it('should render a toolbar', () => context.toolbar.getAttribute('role')!.should.equal('toolbar'));
    it('should label the toolbar', () => context.toolbar.getAttribute('aria-label')!.should.equal('Formatting'));
    it('should render a button per format in order', () =>
        context.buttons.map(button => button.getAttribute('aria-label')).should.deep.equal(['Bold', 'Italic', 'Quote']));
    it('should title every button with its label', () =>
        context.buttons.map(button => button.title).should.deep.equal(['Bold', 'Italic', 'Quote']));
    it('should make every button a plain button', () => context.buttons.map(button => button.type).should.deep.equal(['button', 'button', 'button']));
    it('should announce the shortcut of formats that have one', () =>
        context.buttons.map(button => button.getAttribute('aria-keyshortcuts')).should.deep.equal(['Control+B Meta+B', 'Control+I Meta+I', null]));
    it('should separate the groups', () =>
        Array.from(context.toolbar.children).map(child => child.tagName).should.deep.equal(['BUTTON', 'BUTTON', 'SPAN', 'BUTTON']));
    it('should hide the separator from assistive technology', () => context.toolbar.children[2].getAttribute('aria-hidden')!.should.equal('true'));
    it('should hide every icon from assistive technology', () =>
        context.buttons.map(button => button.firstElementChild!.getAttribute('aria-hidden')).should.deep.equal(['true', 'true', 'true']));
    it('should make the first button the only tab stop', () => context.tabStops.should.deep.equal([0, -1, -1]));
    it('should leave the buttons enabled', () => context.buttons.some(button => button.disabled).should.be.false);
    it('should not mark the buttons disabled', () => context.buttons.some(button => button.hasAttribute('data-disabled')).should.be.false);
});

describe('when rendering disabled', () => {
    let context: a_toolbar_in_the_dom;

    beforeEach(async () => {
        context = new a_toolbar_in_the_dom();
        await context.mount({ disabled: true });
    });

    afterEach(async () => context.unmount());

    it('should disable every button', () => context.buttons.every(button => button.disabled).should.be.true);
    it('should mark every button disabled', () =>
        context.buttons.map(button => button.getAttribute('data-disabled')).should.deep.equal(['true', 'true', 'true']));
});

describe('when rendering without formats', () => {
    let context: a_toolbar_in_the_dom;

    beforeEach(async () => {
        context = new a_toolbar_in_the_dom();
        await context.mount({ formats: [[]] });
    });

    afterEach(async () => context.unmount());

    it('should render no buttons or separators', () => context.toolbar.children.length.should.equal(0));
});

describe('when rendering with parts', () => {
    let context: a_toolbar_in_the_dom;
    const toolbarKeys: string[] = [];

    beforeEach(async () => {
        toolbarKeys.length = 0;
        context = new a_toolbar_in_the_dom();
        await context.mount({
            parts: {
                toolbar: {
                    id: 'host-toolbar',
                    role: 'menubar',
                    className: 'host-toolbar',
                    'data-cratis-part': 'hijacked',
                    'data-host': 'toolbar',
                    onKeyDown: event => toolbarKeys.push(event.key),
                },
                format: {
                    title: 'Host title',
                    className: 'host-format',
                    'data-cratis-part': 'hijacked',
                    'data-host': 'format',
                },
            },
        });
    });

    afterEach(async () => context.unmount());

    it('should pass host attributes to the toolbar', () => context.toolbar.id.should.equal('host-toolbar'));
    it('should pass host data attributes to the toolbar', () => context.toolbar.getAttribute('data-host')!.should.equal('toolbar'));
    it('should keep the toolbar role', () => context.toolbar.getAttribute('role')!.should.equal('toolbar'));
    it('should add the host class to the toolbar', () => context.toolbar.classList.contains('host-toolbar').should.be.true);
    it('should pass host data attributes to every button', () =>
        context.buttons.map(button => button.getAttribute('data-host')).should.deep.equal(['format', 'format', 'format']));
    it('should keep the button titles', () => context.buttons.map(button => button.title).should.deep.equal(['Bold', 'Italic', 'Quote']));
    it('should add the host class to every button', () => context.buttons.every(button => button.classList.contains('host-format')).should.be.true);

    it('should let the host see every key before navigation', async () => {
        await context.press('x');
        await context.press('End');
        toolbarKeys.should.deep.equal(['x', 'End']);
    });
});
