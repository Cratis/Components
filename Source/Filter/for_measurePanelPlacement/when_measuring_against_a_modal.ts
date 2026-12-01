// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import type { PanelPosition } from '../measurePanelPlacement';
import { a_panel_placement, modalMaxHeight, viewportBlock, viewportMaxHeight, type BlockEdges } from './given/a_panel_placement';

let context: a_panel_placement;

beforeEach(() => {
    context = new a_panel_placement();
});

afterEach(() => context.dispose());

describe('when measuring without a modal', () => {
    let position: PanelPosition;

    beforeEach(() => {
        position = context.measure({ modal: 'none' });
    });

    it('should place the panel below its anchor within the viewport', () =>
        position.should.deep.equal({ left: 300, top: 328, bottom: undefined, maxHeight: viewportMaxHeight, width: undefined }));
});

describe('when measuring against a modal that does not hold the portal', () => {
    it('should clamp the panel to the viewport', () =>
        context.measure({ modal: 'elsewhere', modalStyle: { transform: 'scale(1)' } }).maxHeight.should.equal(viewportMaxHeight));
});

describe('when measuring against a modal whose own style makes it the fixed containing block', () => {
    const owningStyles: Record<string, string>[] = [
        { transform: 'matrix(1, 0, 0, 1, 0, 0)' },
        { translate: '10px' },
        { scale: '2' },
        { rotate: '45deg' },
        { perspective: '100px' },
        { filter: 'blur(1px)' },
        { 'backdrop-filter': 'blur(1px)' },
        { contain: 'paint' },
        { contain: 'layout' },
        { contain: 'strict' },
        { contain: 'content' },
        { 'container-type': 'size' },
        { 'container-type': 'inline-size' },
        { willChange: 'transform' },
        { willChange: 'opacity, backdrop-filter' },
        { willChange: 'container-type' },
    ];

    for (const modalStyle of owningStyles) {
        it(`should clamp the panel to the modal for ${JSON.stringify(modalStyle)}`, () =>
            context.measure({ modalStyle }).maxHeight.should.equal(modalMaxHeight));
    }
});

describe('when measuring against a modal whose style does not make it the fixed containing block', () => {
    const nonOwningStyles: Record<string, string>[] = [
        {},
        { 'backdrop-filter': '' },
        { contain: 'size' },
        { 'container-type': 'normal' },
        { willChange: 'opacity' },
    ];

    for (const modalStyle of nonOwningStyles) {
        it(`should clamp the panel to the viewport for ${JSON.stringify(modalStyle)}`, () =>
            context.measure({ modalStyle }).maxHeight.should.equal(viewportMaxHeight));
    }
});

describe('when the modal root probe spans the modal padding box', () => {
    const bordered: BlockEdges = { left: 102, top: 52, right: 698, bottom: 648 };
    const borders = { borderLeftWidth: '2px', borderTopWidth: '2px', borderRightWidth: '2px', borderBottomWidth: '2px' };

    it('should clamp the panel to the modal', () =>
        context.measure({ probe: bordered, rootProbe: bordered, modalStyle: borders }).maxHeight.should.equal(modalMaxHeight));

    it('should clamp the panel to the modal within the edge tolerance', () => {
        const nearly = { ...bordered, right: 698.4 };
        context.measure({ probe: nearly, rootProbe: nearly, modalStyle: borders }).maxHeight.should.equal(modalMaxHeight);
    });

    it('should place the panel relative to the containing block origin', () => {
        const position = context.measure({ probe: bordered, rootProbe: bordered, modalStyle: borders });
        [position.left, position.top].should.deep.equal([198, 276]);
    });

    for (const edge of ['left', 'top', 'right', 'bottom'] as const) {
        it(`should clamp the panel to the viewport when the ${edge} edge is off by a pixel`, () => {
            const off = { ...bordered, [edge]: bordered[edge] + 1 };
            context.measure({ probe: off, rootProbe: off, modalStyle: borders }).maxHeight.should.equal(viewportMaxHeight);
        });
    }
});

describe('when a scaled modal root probe spans the modal padding box', () => {
    const scaled: BlockEdges = { left: 106, top: 56, right: 694, bottom: 644, scale: 2 };
    const borders = { borderLeftWidth: '3px', borderTopWidth: '3px', borderRightWidth: '3px', borderBottomWidth: '3px' };

    it('should clamp the panel to the modal in local pixels', () =>
        context.measure({ probe: scaled, rootProbe: scaled, modalStyle: borders }).maxHeight.should.equal(modalMaxHeight / 2));
});

describe('when the portal container holds its own fixed containing block inside the modal', () => {
    it('should clamp the panel to the modal', () =>
        context.measure({ probe: { left: 120, top: 70, right: 680, bottom: 630 }, rootProbe: viewportBlock }).maxHeight.should.equal(modalMaxHeight));
});

describe('when the portal container and the modal share the viewport as containing block', () => {
    it('should clamp the panel to the viewport', () =>
        context.measure({ probe: viewportBlock, rootProbe: viewportBlock }).maxHeight.should.equal(viewportMaxHeight));
});

describe('when a modal owning the containing block has no layout', () => {
    it('should clamp the panel to the viewport', () =>
        context.measure({ modalStyle: { transform: 'scale(1)' }, modalBounds: { left: 0, top: 0, right: 0, bottom: 0 } }).maxHeight.should.equal(viewportMaxHeight));
});
