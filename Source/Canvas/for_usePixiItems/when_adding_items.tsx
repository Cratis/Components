// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { pixi_items, type Item } from './given/pixi_items';

describe('when adding items', () => {
    const first: Item = { id: 'first', x: 10, y: 20, label: 'First' };
    const second: Item = { id: 'second', x: 30, y: 40, label: 'Second' };
    let context: pixi_items;

    beforeEach(async () => {
        context = new pixi_items();
        await context.mount({ items: [first, second] });
    });

    afterEach(async () => context.unmount());

    it('should render a container for each item', () => context.renderItem.mock.calls.map(call => call[0]).should.deep.equal([first, second]));
    it('should keep the containers by item id', () => [...context.sprites.keys()].should.deep.equal(['first', 'second']));
    it('should add the containers to the world', () => context.world.children.should.deep.equal([context.sprites.get('first'), context.sprites.get('second')]));
    it('should place each container at its item position', () => [context.sprites.get('second')!.x, context.sprites.get('second')!.y].should.deep.equal([30, 40]));
    it('should make the containers interactive', () => context.sprites.get('first')!.eventMode!.should.equal('static'));
    it('should render the stage once', () => context.render.mock.calls.should.deep.equal([[context.stage]]));

    it('should report a pointer down on a container with its item', () => {
        const event = context.pointerDownOn('second');
        context.pointerDowns.should.deep.equal([{ item: second, event }]);
    });
});

describe('when nothing can be drawn yet', () => {
    const item: Item = { id: 'item', x: 1, y: 2, label: 'Item' };
    let notReady: pixi_items;
    let withoutWorld: pixi_items;
    let withoutRenderItem: pixi_items;

    beforeEach(async () => {
        notReady = new pixi_items();
        await notReady.mount({ items: [item], pixiReady: false });
        withoutWorld = new pixi_items();
        await withoutWorld.mount({ items: [item], worldRef: { current: null } });
        withoutRenderItem = new pixi_items();
        await withoutRenderItem.mount({ items: [item], renderItem: undefined });
    });

    afterEach(async () => {
        await notReady.unmount();
        await withoutWorld.unmount();
        await withoutRenderItem.unmount();
    });

    it('should not add containers before pixi is ready', () => notReady.sprites.size.should.equal(0));
    it('should not render before pixi is ready', () => notReady.render.mock.calls.length.should.equal(0));
    it('should not add containers without a world', () => withoutWorld.sprites.size.should.equal(0));
    it('should not render without a world', () => withoutWorld.render.mock.calls.length.should.equal(0));
    it('should not add containers without an item renderer', () => withoutRenderItem.sprites.size.should.equal(0));
    it('should not render without an item renderer', () => withoutRenderItem.render.mock.calls.length.should.equal(0));
});

describe('when pixi becomes ready after the items arrived', () => {
    const item: Item = { id: 'item', x: 1, y: 2, label: 'Item' };
    let context: pixi_items;

    beforeEach(async () => {
        context = new pixi_items();
        await context.mount({ items: [item], pixiReady: false });
        await context.update({ pixiReady: true });
    });

    afterEach(async () => context.unmount());

    it('should add the waiting items', () => [...context.sprites.keys()].should.deep.equal(['item']));
    it('should render the stage', () => context.render.mock.calls.length.should.equal(1));
});

describe('when adding items without an application', () => {
    const item: Item = { id: 'item', x: 1, y: 2, label: 'Item' };
    let context: pixi_items;

    beforeEach(async () => {
        context = new pixi_items();
        await context.mount({ items: [item], appRef: { current: null } });
    });

    afterEach(async () => context.unmount());

    it('should still add the containers', () => [...context.sprites.keys()].should.deep.equal(['item']));
});
