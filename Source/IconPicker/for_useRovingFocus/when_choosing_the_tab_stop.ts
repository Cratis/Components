// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { renderGroup, unmountGroup, type RovingGroupInTheDom } from './given/a_roving_group_in_the_dom';

describe.each([
    ['no preferred item', undefined, [0, -1, -1]],
    ['a preferred item', 1, [-1, 0, -1]],
    ['a preferred item past the last item', 7, [-1, -1, 0]],
    ['a negative preferred item', -2, [0, -1, -1]],
] as const)('when choosing the tab stop with %s', (_description, preferredIndex, expectedTabIndexes) => {
    let group: RovingGroupInTheDom;

    beforeEach(async () => {
        group = await renderGroup(3, 0, preferredIndex);
    });

    afterEach(async () => {
        await unmountGroup(group);
    });

    it('should make the expected item the only tab stop', () => group.tabIndexes().should.deep.equal([...expectedTabIndexes]));
});

describe('when choosing the tab stop after the focused item is removed', () => {
    let group: RovingGroupInTheDom;
    let tabIndexesWhileFocused: number[];

    beforeEach(async () => {
        group = await renderGroup(3, 0, 1);
        await act(async () => group.items()[2].focus());
        tabIndexesWhileFocused = group.tabIndexes();
        await group.setCount(2);
    });

    afterEach(async () => {
        await unmountGroup(group);
    });

    it('should make the focused item the tab stop while it is there', () => tabIndexesWhileFocused.should.deep.equal([-1, -1, 0]));
    it('should fall back to the preferred item', () => group.tabIndexes().should.deep.equal([-1, 0]));

    describe('and the item comes back', () => {
        beforeEach(async () => {
            await group.setCount(3);
        });

        it('should keep the preferred item as the tab stop', () => group.tabIndexes().should.deep.equal([-1, 0, -1]));
    });
});
