// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { BASE_CARD_HEIGHT, BASE_CARD_WIDTH } from '../utils/constants';
import { a_detail_panel_close, cardPosition, resolvedItemId, targetCardPosition } from './given/a_detail_panel_close';

vi.mock('../utils/animations', () => ({ animateZoomAndScroll: vi.fn(), smoothScrollTo: vi.fn() }));
vi.mock('../utils/idResolution', () => ({ resolveLayoutItemId: vi.fn(), getCardPositionFromLayout: vi.fn() }));
vi.mock('../utils/cardPosition', () => ({ createCardPositionCallbacks: vi.fn() }));

let context: a_detail_panel_close;

beforeEach(() => {
    context = new a_detail_panel_close();
});
afterEach(() => context.unmount());

describe('when closing in grouped mode with a changed zoom and a card position', () => {
    beforeEach(() => context.closeWith({
        selectedItem: context.item,
        preSelectionState: { zoom: 0.5, scrollLeft: 120, scrollTop: 80 },
        zoomLevel: 2,
        viewMode: 'grouped',
        hasContainer: true,
    }));

    it('should compute the target card position at the pre-selection zoom and start zooming before animating', () => {
        context.callOrder.slice(0, -1).should.deep.equal([
            ['resolveLayoutItemId', context.data, context.item, context.layout, context.resolveId],
            ['getCardPositionFromLayout', resolvedItemId, context.layout, BASE_CARD_WIDTH, BASE_CARD_HEIGHT],
            ['createCardPositionCallbacks', resolvedItemId, context.grouping, 'grouped', 1800, 600],
            ['getCardPositionAtZoom', 0.5],
            ['setIsZooming', true],
        ]);
        context.callOrder[5][0]!.should.equal('animateZoomAndScroll');
    });

    it('should animate from the current zoom and card position back to the pre-selection state', () => {
        Object.keys(context.animation).sort().should.deep.equal([
            'cardPosition',
            'container',
            'getCardPositionAtZoom',
            'onComplete',
            'onUpdate',
            'startZoom',
            'targetCardPosition',
            'targetScrollLeft',
            'targetScrollTop',
            'targetZoom',
        ]);
        (context.animation.container === context.container).should.equal(true);
        context.animation.cardPosition!.should.deep.equal(cardPosition);
        context.animation.targetCardPosition!.should.deep.equal(targetCardPosition);
        (context.animation.getCardPositionAtZoom === context.getCardPositionAtZoom).should.equal(true);
        context.animation.startZoom.should.equal(2);
        context.animation.targetZoom.should.equal(0.5);
        context.animation.targetScrollLeft.should.equal(120);
        context.animation.targetScrollTop.should.equal(80);
    });

    it('should report each zoom step to the zoom level setter', () => {
        (context.animation.onUpdate === context.setZoomLevel).should.equal(true);
    });

    it('should keep the selection until the animation completes', () => {
        context.setSelectedItem.mock.calls.length.should.equal(0);
        context.setPreSelectionState.mock.calls.length.should.equal(0);
        context.smoothScrollTo.mock.calls.length.should.equal(0);
    });

    describe('and the animation completes', () => {
        beforeEach(() => {
            const onComplete = context.animation.onComplete!;
            context.clearCalls();
            onComplete();
        });

        it('should stop zooming and then clear the selection and pre-selection state', () => {
            context.callOrder.should.deep.equal([
                ['setIsZooming', false],
                ['setSelectedItem', null],
                ['setPreSelectionState', null],
            ]);
        });
    });
});
