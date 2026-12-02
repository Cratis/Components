// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { button, buttons, renderToolbar, toolbar, unmount, type FloatingToolbarInTheDom } from './given/a_floating_toolbar_in_the_dom';

describe('when rendering', () => {
    let rendered: FloatingToolbarInTheDom;

    beforeEach(async () => { rendered = await renderToolbar(); });
    afterEach(async () => unmount(rendered));

    it('should render a toolbar with the given name', () => {
        toolbar()!.getAttribute('role')!.should.equal('toolbar');
        toolbar()!.getAttribute('aria-label')!.should.equal('Item actions');
    });

    it('should name every button after its action', () => {
        buttons().map(candidate => candidate.getAttribute('aria-label')).should.deep.equal(['Copy', 'Pin', 'Locked', 'Yellow', 'Delete']);
    });

    it('should render the toolbar outside the host item', () => rendered.host().contains(toolbar()).should.equal(false));

    it('should show a colour chip instead of an icon for a swatch', () => {
        const chip = button('yellow').querySelector<HTMLElement>('.cratis-floating-toolbar__swatch')!;
        chip.style.getPropertyValue('--cratis-floating-toolbar-swatch').should.equal('#facc15');
    });

    it('should draw a divider before a separated action only', () => {
        const separators = Array.from(toolbar()!.querySelectorAll('[role="separator"]'));
        separators.length.should.equal(1);
        separators[0].nextElementSibling!.getAttribute('data-action-id')!.should.equal('yellow');
    });

    it('should mark a danger action', () => button('delete').classList.contains('cratis-floating-toolbar__button--danger').should.equal(true));
});

describe('when rendering extra content', () => {
    let rendered: FloatingToolbarInTheDom;

    beforeEach(async () => { rendered = await renderToolbar({ children: <button type='button' data-testid='extra'>More</button> }); });
    afterEach(async () => unmount(rendered));

    it('should place it after the actions', () => {
        toolbar()!.lastElementChild!.getAttribute('data-testid')!.should.equal('extra');
    });
});
