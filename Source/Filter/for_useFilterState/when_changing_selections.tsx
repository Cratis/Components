// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import type { FilterDefinition } from '../types';
import { a_filter_state } from './given/a_filter_state';

const filters: FilterDefinition[] = [
    { key: 'status', label: 'Status' },
    { key: 'size', label: 'Size', type: 'number' },
];

let context: a_filter_state;

beforeEach(async () => {
    context = new a_filter_state();
    await context.render(filters);
});

afterEach(async () => {
    await context.unmount();
});

describe('when toggling options on a multi-select filter', () => {
    beforeEach(async () => {
        await context.perform((state) => state.handleToggleFilter('status', 'open', true));
        await context.perform((state) => state.handleToggleFilter('status', 'closed', true));
        await context.perform((state) => state.handleToggleFilter('status', 'open', true));
    });

    it('should keep only the options toggled on', () => context.selected('status').should.deep.equal(['closed']));
});

describe('when toggling options on a single-select filter', () => {
    beforeEach(async () => {
        await context.perform((state) => state.handleToggleFilter('status', 'open', false));
        await context.perform((state) => state.handleToggleFilter('status', 'closed', false));
    });

    it('should replace the selection', () => context.selected('status').should.deep.equal(['closed']));
});

describe('when toggling the selected option off on a single-select filter', () => {
    beforeEach(async () => {
        await context.perform((state) => state.handleToggleFilter('status', 'open', false));
        await context.perform((state) => state.handleToggleFilter('status', 'open', false));
    });

    it('should clear the selection', () => context.selected('status').should.deep.equal([]));
});

describe('when toggling an option on a filter without selections yet', () => {
    beforeEach(async () => {
        await context.perform((state) => state.handleToggleFilter('extra', 'one', true));
    });

    it('should select the option', () => context.selected('extra').should.deep.equal(['one']));
});

describe('when clearing a filter', () => {
    beforeEach(async () => {
        await context.perform((state) => state.handleToggleFilter('status', 'open', true));
        await context.perform((state) => state.handleClearFilter('status'));
    });

    it('should remove every selection', () => context.selected('status').should.deep.equal([]));
});

describe('when changing a range and a custom value', () => {
    beforeEach(async () => {
        await context.perform((state) => state.handleRangeChange('size', [2, 8]));
        await context.perform((state) => state.handleCustomValueChange('owner', 'sample'));
    });

    it('should hold the range', () => context.result.rangeValues.should.deep.equal({ size: [2, 8] }));
    it('should hold the custom value', () => context.result.customValues.should.deep.equal({ owner: 'sample' }));
});
