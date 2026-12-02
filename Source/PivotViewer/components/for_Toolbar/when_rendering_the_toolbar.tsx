// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { a_toolbar, unmountToolbar, type ToolbarInTheDom } from './given/a_toolbar';

describe.each([
    ['at the minimum zoom', 0.1, true, false],
    ['between the limits', 1, false, false],
    ['at the maximum zoom', 3, false, true],
] as const)('when rendering the toolbar %s', (_description, zoomLevel, zoomOutDisabled, zoomInDisabled) => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar({ zoomLevel });
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should only disable zooming out at the minimum', () => toolbar.buttonTitled('Zoom out').disabled.should.equal(zoomOutDisabled));
    it('should only disable zooming in at the maximum', () => toolbar.buttonTitled('Zoom in').disabled.should.equal(zoomInDisabled));
    it('should show the zoom percentage', () => toolbar.find('.pv-zoom-level')!.textContent!.should.equal(`${Math.round(zoomLevel * 100)}%`));
    it('should set the slider to the zoom level', () => toolbar.find<HTMLInputElement>('.pv-zoom-slider')!.value.should.equal(String(zoomLevel)));
});

describe('when rendering the toolbar with the default labels', () => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar({ zoomLevel: 1.25 });
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should not show a title', () => (toolbar.find('.pv-title') === null).should.be.true);
    it('should count the items as events', () => toolbar.find('.pv-count')!.textContent!.should.equal('12 events'));
    it('should title the slider with the zoom percentage', () => toolbar.find('.pv-zoom-slider')!.title.should.equal('Zoom: 125%'));
    it('should name the slider', () => toolbar.find('.pv-zoom-slider')!.getAttribute('aria-label')!.should.equal('Zoom level'));
    it('should title the zoom level', () => toolbar.find('.pv-zoom-level')!.title.should.equal('Click to edit zoom level'));
    it('should title the reset button', () => toolbar.find('.pv-zoom-reset')!.title.should.equal('Reset zoom'));
    it('should name the view modes', () =>
        [...toolbar.container.querySelectorAll('.pv-view-toggle button')].map(button => button.textContent).should.deep.equal(['Collection', 'Grouped']));
    it('should name the dimension select', () => toolbar.find('.pv-dimension-select span')!.textContent!.should.equal('Sort by'));
});

describe('when rendering the toolbar with custom labels and a title', () => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar({
            zoomLevel: 1.25,
            title: 'Orders',
            labels: {
                itemCount: count => `${count} orders`,
                zoom: percent => `Scale ${percent}`,
                zoomLevel: 'Scale',
                editZoomLevel: 'Edit scale',
                resetZoom: 'Reset scale',
                zoomIn: 'Larger',
                zoomOut: 'Smaller',
                collection: 'All',
                grouped: 'Buckets',
                sortBy: 'Order by',
            },
        });
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should show the title', () => toolbar.find('.pv-title')!.textContent!.should.equal('Orders'));
    it('should count the items with the label', () => toolbar.find('.pv-count')!.textContent!.should.equal('12 orders'));
    it('should title the slider with the label', () => toolbar.find('.pv-zoom-slider')!.title.should.equal('Scale 125'));
    it('should name the slider with the label', () => toolbar.find('.pv-zoom-slider')!.getAttribute('aria-label')!.should.equal('Scale'));
    it('should title the zoom level with the label', () => toolbar.find('.pv-zoom-level')!.title.should.equal('Edit scale'));
    it('should title the zoom buttons with the labels', () =>
        [toolbar.buttonTitled('Smaller'), toolbar.buttonTitled('Reset scale'), toolbar.buttonTitled('Larger')].every(Boolean).should.be.true);
    it('should name the view modes with the labels', () =>
        [...toolbar.container.querySelectorAll('.pv-view-toggle button')].map(button => button.textContent).should.deep.equal(['All', 'Buckets']));
    it('should name the dimension select with the label', () => toolbar.find('.pv-dimension-select span')!.textContent!.should.equal('Order by'));
});
