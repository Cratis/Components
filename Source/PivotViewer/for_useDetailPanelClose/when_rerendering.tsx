// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { a_detail_panel_close, type DetailPanelCloseInputs } from './given/a_detail_panel_close';

vi.mock('../utils/animations', () => ({ animateZoomAndScroll: vi.fn(), smoothScrollTo: vi.fn() }));
vi.mock('../utils/idResolution', () => ({ resolveLayoutItemId: vi.fn(), getCardPositionFromLayout: vi.fn() }));
vi.mock('../utils/cardPosition', () => ({ createCardPositionCallbacks: vi.fn() }));

let context: a_detail_panel_close;

beforeEach(() => {
    context = new a_detail_panel_close();
});
afterEach(() => context.unmount());

const inputs: DetailPanelCloseInputs = {
    selectedItem: null,
    preSelectionState: { zoom: 0.5, scrollLeft: 120, scrollTop: 80 },
    zoomLevel: 1,
    viewMode: 'grouped',
    hasContainer: true,
};

describe('when rerendering with the same inputs', () => {
    let first: () => void;

    beforeEach(() => {
        context.render(context.params(inputs));
        first = context.close;
        context.render(context.params(inputs));
    });

    it('should keep the same close callback', () => {
        (context.close === first).should.equal(true);
    });
});

describe.each([
    { name: 'zoom level', change: { zoomLevel: 2 } },
    { name: 'view mode', change: { viewMode: 'collection' as const } },
    { name: 'pre-selection state', change: { preSelectionState: { zoom: 0.5, scrollLeft: 120, scrollTop: 80 } } },
])('when rerendering with a different $name', ({ change }) => {
    let first: () => void;

    beforeEach(() => {
        context.render(context.params(inputs));
        first = context.close;
        context.render(context.params({ ...inputs, ...change }));
    });

    it('should create a new close callback', () => {
        (context.close === first).should.equal(false);
    });
});
