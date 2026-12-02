// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import type { FilterDefinition } from '../types';
import { a_filter_state } from './given/a_filter_state';

const status: FilterDefinition = { key: 'status', label: 'Status' };
const size: FilterDefinition = { key: 'size', label: 'Size', type: 'number' };
const owner: FilterDefinition = { key: 'owner', label: 'Owner' };
const weight: FilterDefinition = { key: 'weight', label: 'Weight', type: 'number' };

let context: a_filter_state;

beforeEach(async () => {
    context = new a_filter_state();
});

afterEach(async () => {
    await context.unmount();
});

describe('when first rendering filters', () => {
    beforeEach(async () => {
        await context.render([status, size]);
    });

    it('should expand the first filter', () => (context.result.expandedFilterKey as string).should.equal('status'));
    it('should start without selections', () => context.selected('status').should.deep.equal([]));
    it('should start without ranges', () => context.result.rangeValues.should.deep.equal({ size: null }));
});

describe('when filters are added after selections were made', () => {
    beforeEach(async () => {
        await context.render([status, size]);
        await context.perform((state) => state.handleToggleFilter('status', 'open', true));
        await context.perform((state) => state.handleRangeChange('size', [1, 5]));
        await context.perform((state) => state.setExpandedFilterKey('size'));
        await context.render([status, size, owner, weight]);
    });

    it('should keep the existing selections', () => context.selected('status').should.deep.equal(['open']));
    it('should start the new filter without selections', () => context.selected('owner').should.deep.equal([]));
    it('should keep the existing ranges and add the new ones', () => context.result.rangeValues.should.deep.equal({ size: [1, 5], weight: null }));
    it('should keep the expanded filter', () => (context.result.expandedFilterKey as string).should.equal('size'));
});

describe('when the expanded filter is removed', () => {
    beforeEach(async () => {
        await context.render([status, size]);
        await context.perform((state) => state.handleToggleFilter('status', 'open', true));
        await context.perform((state) => state.setExpandedFilterKey('status'));
        await context.render([owner, size]);
    });

    it('should expand the first remaining filter', () => (context.result.expandedFilterKey as string).should.equal('owner'));
    it('should drop the removed selections', () => (context.result.filterValues.status === undefined).should.equal(true));
});

describe('when a filter key names an object member', () => {
    beforeEach(async () => {
        await context.render([status]);
        await context.render([status, { key: 'toString', label: 'Sample', type: 'number' }, { key: 'valueOf', label: 'Sample' }]);
    });

    it('should start the range without a value', () => (context.result.rangeValues.toString === null).should.equal(true));
    it('should start the option filter without selections', () => context.selected('valueOf').should.deep.equal([]));
});

describe('when a selection is keyed by a prototype setter name', () => {
    beforeEach(async () => {
        await context.render([{ key: '__proto__', label: 'Proto' }, { key: 'constructor', label: 'Ctor', type: 'number' }]);
        await context.perform((state) => state.handleToggleFilter('__proto__', 'open', true));
        await context.perform((state) => state.handleRangeChange('constructor', [1, 5]));
        await context.render([{ key: '__proto__', label: 'Proto' }, { key: 'constructor', label: 'Ctor', type: 'number' }, owner]);
    });

    it('should keep the selection as an own entry', () =>
        Object.hasOwn(context.result.filterValues, '__proto__').should.be.true);
    it('should keep the selected option', () =>
        [...Object.getOwnPropertyDescriptor(context.result.filterValues, '__proto__')!.value as Set<string>].should.deep.equal(['open']));
    it('should keep the range as an own entry', () =>
        (Object.getOwnPropertyDescriptor(context.result.rangeValues, 'constructor')!.value as number[]).should.deep.equal([1, 5]));
    it('should leave the prototype untouched', () =>
        (Object.getPrototypeOf(context.result.filterValues) === Object.prototype).should.be.true);
});

describe('when the filters are removed', () => {
    beforeEach(async () => {
        await context.render([status, size]);
        await context.render(undefined);
    });

    it('should collapse every filter', () => (context.result.expandedFilterKey === null).should.equal(true));
    it('should drop every selection', () => context.result.filterValues.should.deep.equal({}));
    it('should drop every range', () => context.result.rangeValues.should.deep.equal({}));
});

describe('when the filter keys stay the same', () => {
    beforeEach(async () => {
        await context.render([status, size]);
        await context.perform((state) => state.handleToggleFilter('status', 'open', true));
        await context.render([{ ...status }, { ...size }]);
    });

    it('should keep the selections', () => context.selected('status').should.deep.equal(['open']));
});
