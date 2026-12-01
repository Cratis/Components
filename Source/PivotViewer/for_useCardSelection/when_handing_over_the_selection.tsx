// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { a_card_selection_hook } from './given/a_card_selection_hook';

vi.mock('../utils/selection', () => ({ handleCardSelection: vi.fn() }));
vi.mock('../utils/cardPosition', () => ({ createCardPositionCallbacks: vi.fn() }));

let context: a_card_selection_hook;

beforeEach(() => {
    context = new a_card_selection_hook();
});
afterEach(() => context.unmount());

describe('when handing over the selection', () => {
    beforeEach(() => {
        context.render({ viewMode: 'grouped', zoomLevel: 2 });
        context.click(context.data[1]);
    });

    it('should handle the selection once', () => {
        context.handleCardSelection.mock.calls.length.should.equal(1);
    });

    it('should hand over the clicked item, the container and the spacer', () => {
        (context.selection.item === context.data[1]).should.equal(true);
        (context.selection.container === context.container).should.equal(true);
        (context.selection.spacer === context.spacer).should.equal(true);
    });

    it('should hand over the view mode, zoom and state from before the selection', () => {
        context.selection.viewMode.should.equal('grouped');
        context.selection.zoomLevel.should.equal(2);
        (context.selection.preSelectionState === context.preSelectionState).should.equal(true);
    });

    it('should hand over a copy of the scroll position', () => {
        context.selection.startScrollPosition!.should.deep.equal({ x: 15, y: 25 });
        (context.selection.startScrollPosition === context.scrollPosition).should.equal(false);
    });

    it('should hand over the state setters', () => {
        (context.selection.setZoomLevel === context.setZoomLevel).should.equal(true);
        (context.selection.setIsZooming === context.setIsZooming).should.equal(true);
        (context.selection.setSelectedItem === context.setSelectedItem).should.equal(true);
        (context.selection.setPreSelectionState === context.setPreSelectionState).should.equal(true);
    });
});

describe('when handing over the selection without a spacer', () => {
    beforeEach(() => {
        context.render({ withoutSpacer: true });
        context.click(context.data[1]);
    });

    it('should hand over no spacer', () => {
        (context.selection.spacer === null).should.equal(true);
    });
});

describe('when rendering again with the same inputs', () => {
    beforeEach(() => context.render());

    it('should keep the same click handler', () => {
        const first = context.result;
        context.render();
        (context.result === first).should.equal(true);
    });

    it('should create a new click handler when the zoom changes', () => {
        const first = context.result;
        context.render({ zoomLevel: 2 });
        (context.result === first).should.equal(false);
    });
});
