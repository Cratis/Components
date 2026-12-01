// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import type * as PIXI from 'pixi.js';
import { pixi_items, type Item } from './given/pixi_items';

describe('when items change', () => {
    const kept: Item = { id: 'kept', x: 10, y: 20, label: 'Kept' };
    const removed: Item = { id: 'removed', x: 30, y: 40, label: 'Removed' };
    const moved: Item = { id: 'kept', x: 50, y: 60, label: 'Moved' };
    const added: Item = { id: 'added', x: 70, y: 80, label: 'Added' };
    let context: pixi_items;
    let keptContainer: PIXI.Container;
    let removedContainer: PIXI.Container;

    beforeEach(async () => {
        context = new pixi_items();
        await context.mount({ items: [kept, removed] });
        keptContainer = context.sprites.get('kept')!;
        removedContainer = context.sprites.get('removed')!;
        await context.update({ items: [moved, added] });
    });

    afterEach(async () => context.unmount());

    it('should only render containers for new items', () => context.renderItem.mock.calls.map(call => call[0]).should.deep.equal([kept, removed, added]));
    it('should keep the container of an item still present', () => context.sprites.get('kept')!.should.equal(keptContainer));
    it('should move the container of an item still present', () => [keptContainer.x, keptContainer.y].should.deep.equal([50, 60]));
    it('should forget the container of a removed item', () => context.sprites.has('removed').should.be.false);
    it('should take the container of a removed item out of the world', () => context.world.children.includes(removedContainer).should.be.false);
    it('should destroy the container of a removed item', () => removedContainer.destroyed.should.be.true);
    it('should add the container of a new item to the world', () => context.world.children.should.deep.equal([keptContainer, context.sprites.get('added')]));
    it('should render the stage after each change', () => context.render.mock.calls.length.should.equal(2));

    it('should report a pointer down on a kept container with the latest item, once', () => {
        const event = context.pointerDownOn('kept');
        context.pointerDowns.should.deep.equal([{ item: moved, event }]);
    });
});

describe('when the pointer down handler changes', () => {
    const item: Item = { id: 'item', x: 1, y: 2, label: 'Item' };
    const received: Item[] = [];
    let context: pixi_items;

    beforeEach(async () => {
        context = new pixi_items();
        await context.mount({ items: [item], onItemPointerDownRef: { current: undefined } });
        await context.update({ onItemPointerDownRef: { current: (pressed) => received.push(pressed) } });
        context.pointerDownOn('item');
    });

    afterEach(async () => context.unmount());

    it('should report the pointer down to the latest handler', () => received.should.deep.equal([item]));
});

describe('when the last item is removed', () => {
    const item: Item = { id: 'item', x: 1, y: 2, label: 'Item' };
    let context: pixi_items;

    beforeEach(async () => {
        context = new pixi_items();
        await context.mount({ items: [item] });
        await context.update({ items: [] });
    });

    afterEach(async () => context.unmount());

    it('should leave the world empty', () => context.world.children.length.should.equal(0));
    it('should still render the stage so the pixels are cleared', () => context.render.mock.calls.should.deep.equal([[context.stage], [context.stage]]));
});
