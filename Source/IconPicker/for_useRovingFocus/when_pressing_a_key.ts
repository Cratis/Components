// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { press, renderGroup, unmountGroup, type RovingGroupInTheDom } from './given/a_roving_group_in_the_dom';

/** Six items; with three columns they make two rows of three. */
describe.each([
    ['Right in a grid', 3, 1, 'ArrowRight', {}, 2, true],
    ['Left in a grid', 3, 1, 'ArrowLeft', {}, 0, true],
    ['Down in a grid', 3, 1, 'ArrowDown', {}, 4, true],
    ['Up in a grid', 3, 4, 'ArrowUp', {}, 1, true],
    ['Home in a grid', 3, 4, 'Home', {}, 0, true],
    ['End in a grid', 3, 1, 'End', {}, 5, true],
    ['Right on the last item', 3, 5, 'ArrowRight', {}, 5, true],
    ['Left on the first item', 3, 0, 'ArrowLeft', {}, 0, true],
    ['Down on the last row', 3, 4, 'ArrowDown', {}, 4, true],
    ['Up on the first row', 3, 1, 'ArrowUp', {}, 1, true],
    ['Right in a single row', 0, 1, 'ArrowRight', {}, 2, true],
    ['Down in a single row', 0, 1, 'ArrowDown', {}, 1, false],
    ['Up in a single row', 0, 1, 'ArrowUp', {}, 1, false],
    ['Down with negative columns', -2, 1, 'ArrowDown', {}, 1, false],
    ['a key that does not move focus', 3, 1, 'a', {}, 1, false],
    ['Right with Alt held', 3, 1, 'ArrowRight', { altKey: true }, 1, false],
    ['Right with Control held', 3, 1, 'ArrowRight', { ctrlKey: true }, 1, false],
    ['Right with Meta held', 3, 1, 'ArrowRight', { metaKey: true }, 1, false],
] as const)('when pressing %s', (_description, columns, start, key, modifiers, expectedFocus, expectedPrevented) => {
    let group: RovingGroupInTheDom;
    let notPrevented: boolean;

    beforeEach(async () => {
        group = await renderGroup(6, columns);
        const item = group.items()[start];
        await act(async () => item.focus());
        notPrevented = await press(item.firstElementChild!, key, modifiers);
    });

    afterEach(async () => {
        await unmountGroup(group);
    });

    it('should focus the expected item', () => group.items().indexOf(document.activeElement as HTMLButtonElement).should.equal(expectedFocus));
    it('should only take over keys that move focus', () => notPrevented.should.equal(!expectedPrevented));
    it('should keep the focused item as the only tab stop', () =>
        group.items().map(item => item.tabIndex).should.deep.equal(group.items().map((_, index) => (index === expectedFocus ? 0 : -1))));
});
