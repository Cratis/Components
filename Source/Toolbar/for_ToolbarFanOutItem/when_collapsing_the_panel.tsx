// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import type React from 'react';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { endTransition, mount, panel, toggle, unmount } from './given/a_fan_out_item_in_the_dom';

vi.mock('../../Common/Tooltip', () => ({
    Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

describe('when collapsing a settled panel', () => {
    let clipPaths: string[];

    beforeEach(async () => {
        await mount();
        await toggle();
        await endTransition(panel(), 'clip-path');
        clipPaths = [];
        const style = panel().style;
        const setProperty = style.setProperty.bind(style);
        vi.spyOn(style, 'setProperty').mockImplementation((property, value, priority) => {
            if (property === 'clip-path') clipPaths.push(String(value));
            setProperty(property, value, priority);
        });
        await toggle();
    });
    afterEach(unmount);

    it('should restore an interpolable clip-path before closing', () => clipPaths.should.deep.equal(['inset(0 0 0 0 round 1rem)']));
    it('should leave no inline clip-path behind', () => panel().style.getPropertyValue('clip-path').should.equal(''));
    it('should leave no inline transition behind', () => panel().style.getPropertyValue('transition').should.equal(''));
    it('should no longer be settled', () => panel().hasAttribute('data-settled').should.equal(false));
    it('should collapse', () => panel().hasAttribute('data-open').should.equal(false));
});

describe('when collapsing a panel that has not settled', () => {
    let properties: string[];

    beforeEach(async () => {
        await mount();
        await toggle();
        properties = [];
        vi.spyOn(panel().style, 'setProperty').mockImplementation((property) => { properties.push(property); });
        await toggle();
    });
    afterEach(unmount);

    it('should leave the inline style alone', () => properties.length.should.equal(0));
    it('should collapse', () => panel().hasAttribute('data-open').should.equal(false));
});
