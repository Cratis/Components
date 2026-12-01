// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import type { ToolbarProps } from '../Toolbar';
import { a_toolbar, unmountToolbar, type ToolbarInTheDom } from './given/a_toolbar';

type Callback = keyof ToolbarProps<object> & `on${string}`;
const callsOf = (toolbar: ToolbarInTheDom, callback: Callback) =>
    (toolbar.props[callback] as unknown as { mock: { calls: unknown[][] } }).mock.calls;

describe.each([
    ['the filter button', '.pv-filter-icon-button', 'onFiltersToggle'],
    ['zoom out', 'button[title="Zoom out"]', 'onZoomOut'],
    ['reset zoom', '.pv-zoom-reset', 'onZoomReset'],
    ['zoom in', 'button[title="Zoom in"]', 'onZoomIn'],
] as const)('when clicking %s', (_description, selector, callback) => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar();
        await act(async () => toolbar.find(selector)!.click());
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should call its handler once', () => callsOf(toolbar, callback).length.should.equal(1));
});

describe.each([
    ['Grouped', 'collection', 'grouped', ['active', '']],
    ['Collection', 'grouped', 'collection', ['', 'active']],
] as const)('when choosing the %s view', (label, viewMode, expectedMode, expectedClasses) => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar({ viewMode });
        const button = [...toolbar.container.querySelectorAll<HTMLButtonElement>('.pv-view-toggle button')].find(candidate => candidate.textContent === label)!;
        await act(async () => button.click());
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should mark the current view active', () =>
        [...toolbar.container.querySelectorAll('.pv-view-toggle button')].map(button => button.className).should.deep.equal([...expectedClasses]));
    it('should ask for the chosen view', () => callsOf(toolbar, 'onViewModeChange').should.deep.equal([[expectedMode]]));
});

describe('when choosing a dimension', () => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar();
        const select = toolbar.find<HTMLSelectElement>('.pv-dimension-select select')!;
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select, 'name');
            select.dispatchEvent(new Event('change', { bubbles: true }));
        });
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should offer every dimension', () =>
        [...toolbar.container.querySelectorAll('option')].map(option => [option.value, option.textContent]).should.deep.equal([['category', 'Category'], ['name', 'Name']]));
    it('should ask for the chosen dimension', () => callsOf(toolbar, 'onDimensionChange').should.deep.equal([['name']]));
});

describe('when moving the zoom slider', () => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar();
        const slider = toolbar.find<HTMLInputElement>('.pv-zoom-slider')!;
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(slider, '2');
            slider.dispatchEvent(new Event('input', { bubbles: true }));
        });
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should hand the slider event to its handler', () => callsOf(toolbar, 'onZoomSlider').length.should.equal(1));
});

describe.each([
    ['without filters', { hasFilters: false }, false, false],
    ['with closed filters', { hasFilters: true, filtersOpen: false }, true, false],
    ['with open filters', { hasFilters: true, filtersOpen: true }, true, true],
] as const)('when rendering the filter button %s', (_description, overrides, shown, active) => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar(overrides);
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should only show the button when there are filters', () => (toolbar.find('.pv-filter-icon-button') !== null).should.equal(shown));
    it('should only mark the button active when the filters are open', () =>
        (toolbar.find('.pv-filter-icon-button.active') !== null).should.equal(active));
    it('should hand the button to the ref when shown', () => (toolbar.props.filterButtonRef.current !== null).should.equal(shown));
    it('should not show a badge without active filters', () => (toolbar.find('.pv-filter-badge') === null).should.be.true);
});

describe('when rendering the filter button with active filters', () => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar({ activeFilterCount: 3 });
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should show the count in the badge', () => toolbar.find('.pv-filter-badge')!.textContent!.should.equal('3'));
});
