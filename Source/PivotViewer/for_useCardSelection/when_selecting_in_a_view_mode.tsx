// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { a_card_selection_hook } from './given/a_card_selection_hook';

vi.mock('../utils/selection', () => ({ handleCardSelection: vi.fn() }));
vi.mock('../utils/cardPosition', () => ({ createCardPositionCallbacks: vi.fn() }));

let context: a_card_selection_hook;

beforeEach(() => {
    context = new a_card_selection_hook();
});
afterEach(() => context.unmount());

describe.each([
    { zoomLevel: 0.5, targetZoom: 1.2 },
    { zoomLevel: 1, targetZoom: 1.2 },
    { zoomLevel: 2, targetZoom: 2.4 },
    { zoomLevel: 3, targetZoom: 3 },
])('when selecting in the grouped view at zoom $zoomLevel', ({ zoomLevel, targetZoom }) => {
    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel });
        context.click(context.data[1]);
    });

    it('should compute card positions for the selection zoom of a viewport narrowed by that zoom', () => {
        context.createCardPositionCallbacks.mock.calls.length.should.equal(1);
        const [itemId, grouping, viewMode, width, height] = context.createCardPositionCallbacks.mock.calls[0];
        itemId.should.equal(1);
        ((grouping as unknown) === context.grouping).should.equal(true);
        viewMode.should.equal('grouped');
        width.should.be.closeTo(1200 / targetZoom, 1e-9);
        height.should.equal(600);
    });

    it('should look up the card position and then the layout size at the selection zoom', () => {
        context.getCardPositionAtZoom.mock.calls.length.should.equal(1);
        context.getCardPositionAtZoom.mock.calls[0][0].should.be.closeTo(targetZoom, 1e-9);
        context.getLayoutSizeAtZoom.mock.calls.length.should.equal(1);
        context.getLayoutSizeAtZoom.mock.calls[0][0].should.be.closeTo(targetZoom, 1e-9);
        context.getCardPositionAtZoom.mock.invocationCallOrder[0].should.be.lessThan(context.getLayoutSizeAtZoom.mock.invocationCallOrder[0]);
    });

    it('should hand over the target position and the height of the layout at the selection zoom', () => {
        context.selection.targetCardPosition!.should.deep.equal({ x: 70, y: 80, width: 200, height: 176 });
        context.selection.totalHeight!.should.equal(2500);
    });

    it('should hand over the position callbacks', () => {
        (context.selection.getCardPositionAtZoom === context.getCardPositionAtZoom).should.equal(true);
        (context.selection.getLayoutSizeAtZoom === context.getLayoutSizeAtZoom).should.equal(true);
    });
});

describe('when selecting in the grouped view and the card has no position at the selection zoom', () => {
    beforeEach(() => {
        context.targetPosition = null;
        context.render({ viewMode: 'grouped' });
        context.click(context.data[1]);
    });

    it('should hand over no target position', () => {
        (context.selection.targetCardPosition === null).should.equal(true);
    });

    it('should still hand over the height of the layout at the selection zoom', () => {
        context.selection.totalHeight!.should.equal(2500);
    });
});

describe.each([
    { name: 'the collection view with a card in the layout', viewMode: 'collection' as const, id: undefined },
    { name: 'the collection view with a card outside the layout', viewMode: 'collection' as const, id: 'missing' },
    { name: 'the grouped view with a card outside the layout', viewMode: 'grouped' as const, id: 'missing' },
])('when selecting in $name', ({ viewMode, id }) => {
    beforeEach(() => {
        context.render({ viewMode, zoomLevel: 2 });
        context.click(context.data[1], id);
    });

    it('should not compute positions at another zoom', () => {
        context.createCardPositionCallbacks.mock.calls.length.should.equal(0);
    });

    it('should hand over no target position and no position callbacks', () => {
        (context.selection.targetCardPosition === null).should.equal(true);
        (context.selection.getCardPositionAtZoom === null).should.equal(true);
        (context.selection.getLayoutSizeAtZoom === null).should.equal(true);
    });

    it('should hand over the height of the current layout', () => {
        context.selection.totalHeight!.should.equal(700);
    });
});
