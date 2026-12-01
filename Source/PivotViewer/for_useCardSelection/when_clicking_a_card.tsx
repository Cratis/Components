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

describe('when clicking a card while panning', () => {
    beforeEach(() => {
        context.render({ isPanning: true });
        context.click(context.data[1]);
    });

    it('should not handle the selection', () => {
        context.handleCardSelection.mock.calls.length.should.equal(0);
    });
});

describe('when clicking a card without a container', () => {
    beforeEach(() => {
        context.render({ withoutContainer: true });
        context.click(context.data[1]);
    });

    it('should not handle the selection', () => {
        context.handleCardSelection.mock.calls.length.should.equal(0);
    });
});

describe.each([
    { name: 'no sprite id', id: undefined },
    { name: 'a null sprite id', id: null },
])('when clicking a card with $name', ({ id }) => {
    beforeEach(() => {
        context.render({ viewMode: 'collection' });
        context.click(context.data[1], id);
    });

    it('should identify the card by its index in the data', () => {
        context.selection.itemId.should.equal(1);
        context.resolveId.mock.calls.length.should.equal(0);
    });

    it('should hand over the card position from the layout at the base card size', () => {
        context.selection.cardPosition!.should.deep.equal({ x: 30, y: 40, width: 200, height: 176 });
    });
});

describe('when clicking a card whose sprite id is the layout key as a string', () => {
    beforeEach(() => {
        context.render({ viewMode: 'collection' });
        context.click(context.data[0], '2');
    });

    it('should use the matching numeric layout key', () => {
        context.selection.itemId.should.equal(2);
        context.resolveId.mock.calls.length.should.equal(0);
    });

    it('should hand over the position of that layout key', () => {
        context.selection.cardPosition!.should.deep.equal({ x: 50, y: 60, width: 200, height: 176 });
    });
});

describe('when clicking a card whose sprite id is not in the layout', () => {
    beforeEach(() => {
        context.render({ viewMode: 'collection' });
        context.click(context.data[0], 'missing');
    });

    it('should keep the sprite id as is', () => {
        context.selection.itemId.should.equal('missing');
    });

    it('should hand over no card position', () => {
        (context.selection.cardPosition === null).should.equal(true);
    });
});

describe('when clicking an item that is no longer in the data', () => {
    const stale = { id: 'stale' };

    beforeEach(() => {
        context.render({ viewMode: 'collection' });
        context.click(stale);
    });

    it('should resolve it through the id resolver', () => {
        context.resolveId.mock.calls.should.deep.equal([[stale, 0]]);
        context.selection.itemId.should.equal(2);
    });
});

describe('when clicking a card with nothing selected', () => {
    beforeEach(() => {
        context.render({ viewMode: 'collection' });
        context.click(context.data[1]);
    });

    it('should hand over no selected item id', () => {
        (context.selection.selectedItemId === null).should.equal(true);
    });
});

describe('when clicking a card while another card is selected', () => {
    beforeEach(() => {
        context.render({ viewMode: 'collection', selectedItem: context.data[0] });
        context.click(context.data[1]);
    });

    it('should hand over the layout key of the selected card', () => {
        context.selection.selectedItemId!.should.equal(0);
    });
});

describe('when clicking a card while a stale item is selected', () => {
    const stale = { id: 'stale' };

    beforeEach(() => {
        context.render({ viewMode: 'collection', selectedItem: stale });
        context.click(context.data[1]);
    });

    it('should resolve the selected item through the id resolver', () => {
        context.resolveId.mock.calls.should.deep.equal([[stale, 0]]);
        context.selection.selectedItemId!.should.equal(2);
    });
});
