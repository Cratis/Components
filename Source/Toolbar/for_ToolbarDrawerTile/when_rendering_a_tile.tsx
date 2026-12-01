// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, it } from 'vitest';
import { ToolbarDrawerTile, type ToolbarDrawerTileProps } from '../ToolbarDrawerTile';

const renderTile = (props: Partial<ToolbarDrawerTileProps>) => {
    const container = document.createElement('div');
    container.innerHTML = renderToStaticMarkup(<ToolbarDrawerTile title='Sample' draggable={false} {...props} />);
    return container.querySelector<HTMLButtonElement>('[data-cratis-part="toolbar-folder-tile"]')!;
};

const reasonOf = (tile: HTMLButtonElement) => tile.querySelector('.toolbar-drawer-tile__reason');
const rootPart = { title: 'Root title', 'aria-describedby': 'root-description', className: 'root-part' };

describe('when rendering a disabled tile with a reason', () => {
    let tile: HTMLButtonElement;

    beforeEach(() => {
        tile = renderTile({ disabled: true, disabledReason: 'Not available here', draggable: true, root: rootPart });
    });

    it('should use the reason as the title', () => tile.title.should.equal('Not available here'));
    it('should be described by the rendered reason', () => tile.getAttribute('aria-describedby')!.should.equal(reasonOf(tile)!.id));
    it('should render the reason text', () => reasonOf(tile)!.textContent!.should.equal('Not available here'));
    it('should report itself as disabled', () => [tile.getAttribute('aria-disabled'), tile.getAttribute('data-disabled')].should.deep.equal(['true', 'true']));
    it('should not be draggable', () => tile.getAttribute('draggable')!.should.equal('false'));
    it('should not be marked draggable', () => tile.classList.contains('toolbar-button--draggable').should.equal(false));
});

describe.each([
    ['without a reason', undefined],
    ['with an empty reason', ''],
])('when rendering a disabled tile %s', (_description, disabledReason) => {
    let tile: HTMLButtonElement;

    beforeEach(() => {
        tile = renderTile({ disabled: true, disabledReason, root: rootPart });
    });

    it('should keep the root title', () => tile.title.should.equal('Root title'));
    it('should keep the root description', () => tile.getAttribute('aria-describedby')!.should.equal('root-description'));
    it('should not render a reason', () => (reasonOf(tile) === null).should.equal(true));
});

describe('when rendering an enabled tile with a reason', () => {
    let tile: HTMLButtonElement;

    beforeEach(() => {
        tile = renderTile({ disabledReason: 'Not available here', root: rootPart });
    });

    it('should keep the root title', () => tile.title.should.equal('Root title'));
    it('should not render a reason', () => (reasonOf(tile) === null).should.equal(true));
    it('should not report itself as disabled', () => [tile.hasAttribute('aria-disabled'), tile.hasAttribute('data-disabled')].should.deep.equal([false, false]));
});

describe('when rendering an active draggable tile', () => {
    let tile: HTMLButtonElement;

    beforeEach(() => {
        tile = renderTile({ active: true, draggable: true, itemId: 'sample-item', className: 'custom', root: rootPart });
    });

    it('should be draggable', () => tile.getAttribute('draggable')!.should.equal('true'));
    it('should be pressed', () => tile.getAttribute('aria-pressed')!.should.equal('true'));
    it('should mark itself active and selected', () => [tile.getAttribute('data-active'), tile.getAttribute('data-selected')].should.deep.equal(['true', 'true']));
    it('should mark itself active and draggable', () => ['toolbar-button--active', 'toolbar-button--draggable'].every((name) => tile.classList.contains(name)).should.equal(true));
    it('should keep the root and caller classes', () => ['root-part', 'custom'].every((name) => tile.classList.contains(name)).should.equal(true));
    it('should expose the item id', () => tile.getAttribute('data-item-id')!.should.equal('sample-item'));
});

describe('when rendering an inactive tile', () => {
    let tile: HTMLButtonElement;

    beforeEach(() => {
        tile = renderTile({ active: false });
    });

    it('should not mark itself active or selected', () => [tile.hasAttribute('data-active'), tile.hasAttribute('data-selected')].should.deep.equal([false, false]));
    it('should not be marked active', () => tile.classList.contains('toolbar-button--active').should.equal(false));
});

describe.each([
    ['an icon-font class', 'sample-icon', true],
    ['an empty icon-font class', '', false],
    ['no icon', undefined, false],
    ['a null icon', null, false],
])('when rendering a tile with %s', (_description, icon, shown) => {
    it(`should ${shown ? '' : 'not '}render the icon part`, () => {
        const tile = renderTile({ icon: icon as ToolbarDrawerTileProps['icon'], iconPart: { className: 'icon-part' } });
        (tile.querySelector('[data-cratis-part="toolbar-folder-tile-icon"]') !== null).should.equal(shown);
    });
});
