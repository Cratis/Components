// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { press, renderGroup, unmountGroup, type RovingGroupInTheDom } from './given/a_roving_group_in_the_dom';

describe('when pressing a key outside an item', () => {
    let group: RovingGroupInTheDom;
    let notPrevented: boolean;

    beforeEach(async () => {
        group = await renderGroup(3, 0);
        notPrevented = await press(group.container.firstElementChild!, 'Home');
    });

    afterEach(async () => {
        await unmountGroup(group);
    });

    it('should leave the key to the browser', () => notPrevented.should.be.true);
    it('should not move focus to an item', () => group.items().includes(document.activeElement as HTMLButtonElement).should.be.false);
});
