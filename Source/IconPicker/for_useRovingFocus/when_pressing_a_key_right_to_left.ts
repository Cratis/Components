// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { press, renderGroup, unmountGroup, type RovingGroupInTheDom } from './given/a_roving_group_in_the_dom';

describe.each([
    ['Left', 'ArrowLeft', 2],
    ['Right', 'ArrowRight', 0],
] as const)('when pressing %s in a right-to-left layout', (_description, key, expectedFocus) => {
    let group: RovingGroupInTheDom;

    beforeEach(async () => {
        group = await renderGroup(3, 0);
        group.container.setAttribute('dir', 'rtl');
        const item = group.items()[1];
        await act(async () => item.focus());
        await press(item, key);
    });

    afterEach(async () => {
        await unmountGroup(group);
    });

    it('should move focus in the visual direction', () => group.items().indexOf(document.activeElement as HTMLButtonElement).should.equal(expectedFocus));
});
