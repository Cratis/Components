// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import type React from 'react';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { child, endTransition, mount, panel, toggle, unmount } from './given/a_fan_out_item_in_the_dom';

vi.mock('../../Common/Tooltip', () => ({
    Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

describe.each([
    ['the expanded panel finishes its clip-path reveal', true, panel, 'clip-path', true],
    ['the expanded panel finishes another transition', true, panel, 'opacity', false],
    ['a nested element finishes a clip-path transition', true, child, 'clip-path', false],
    ['the collapsed panel finishes its clip-path transition', false, panel, 'clip-path', false],
] as [string, boolean, () => HTMLElement, string, boolean][])('when %s', (_description, expand, target, propertyName, settles) => {
    beforeEach(async () => {
        await mount();
        if (expand) await toggle();
        await endTransition(target(), propertyName);
    });
    afterEach(unmount);

    it('should settle only for the panel reveal', () => {
        (panel().getAttribute('data-settled') === 'true').should.equal(settles);
        panel().classList.contains('toolbar-fanout-panel--settled').should.equal(settles);
    });
});
