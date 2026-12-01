// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { syncScrollSprites } from '../components/pivot/syncScrollSprites';
import { createCardSprite, updateCardContent } from '../components/pivot/sprites';
import type { CardSprite } from '../components/pivot/constants';
import { a_scroll_sync_hook } from './given/a_scroll_sync_hook';

vi.mock('../components/pivot/syncScrollSprites', () => ({ syncScrollSprites: vi.fn() }));
vi.mock('../components/pivot/sprites', () => ({ createCardSprite: vi.fn(), updateCardContent: vi.fn() }));

type SyncParams = Parameters<typeof syncScrollSprites>[0];

const sync = vi.mocked(syncScrollSprites);
const create = vi.mocked(createCardSprite);
const update = vi.mocked(updateCardContent);
let context: a_scroll_sync_hook;
let params: SyncParams;

beforeEach(() => {
    sync.mockReset();
    create.mockReset();
    update.mockReset();
    sync.mockReturnValue({ pending: false } as ReturnType<typeof syncScrollSprites>);
    context = new a_scroll_sync_hook();
    context.render({ selectedId: 'a' });
    context.scroll();
    context.runFrame();
    params = sync.mock.calls[0][0];
});
afterEach(() => context.dispose());

describe('when the sync creates a card sprite', () => {
    const sprite = { name: 'created' } as unknown as CardSprite;
    let created: unknown;

    beforeEach(() => {
        create.mockReturnValue(sprite);
        created = params.createCardSprite('a', 10, 20);
    });

    it('should return the created sprite', () => {
        (created === sprite).should.equal(true);
    });

    it('should create it at the position with the items, dimensions, colors, renderer and id resolver', () => {
        const [id, x, y, items, , , cardWidth, cardHeight, colors, renderer, resolveId] = create.mock.calls[0];
        id.should.equal('a');
        x.should.equal(10);
        y.should.equal(20);
        (items === context.items).should.equal(true);
        cardWidth.should.equal(120);
        cardHeight.should.equal(80);
        (colors === (context.cardColorsRef.current as unknown)).should.equal(true);
        (renderer === context.cardRenderer).should.equal(true);
        (resolveId === context.resolveId).should.equal(true);
    });

    describe('and the card is clicked after the click handler changed', () => {
        const latest = vi.fn();
        const event = new MouseEvent('click');

        beforeEach(() => {
            context.onCardClickRef.current = latest;
            const onClick = create.mock.calls[0][4];
            onClick({ id: 'a' }, event, 'a');
        });

        it('should call the latest click handler', () => {
            latest.mock.calls.should.deep.equal([[{ id: 'a' }, event, 'a']]);
        });
    });

    describe('and a pan starts on the card after the pan handler changed', () => {
        const latest = vi.fn();
        const event = new MouseEvent('mousedown');

        beforeEach(() => {
            context.onPanStartRef.current = latest;
            const onPanStart = create.mock.calls[0][5];
            onPanStart(event);
        });

        it('should call the latest pan handler with the originating event', () => {
            latest.mock.calls.length.should.equal(1);
            (latest.mock.calls[0][0] === event).should.equal(true);
        });
    });
});

describe('when the sync updates a card sprite', () => {
    const sprite = { name: 'existing' } as unknown as CardSprite;
    const item = { id: 'b' };

    beforeEach(() => params.updateCardContent(sprite, item));

    it('should update it with the selection, dimensions, colors and renderer', () => {
        update.mock.calls.length.should.equal(1);
        const [updated, updatedItem, selectedId, cardWidth, cardHeight, colors, renderer] = update.mock.calls[0];
        (updated === sprite).should.equal(true);
        (updatedItem === item).should.equal(true);
        selectedId!.should.equal('a');
        cardWidth.should.equal(120);
        cardHeight.should.equal(80);
        (colors === (context.cardColorsRef.current as unknown)).should.equal(true);
        (renderer === context.cardRenderer).should.equal(true);
    });
});
