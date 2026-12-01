// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { updateGroupBackgrounds } from '../components/pivot/groups';
import { a_group_backgrounds_hook } from './given/a_group_backgrounds_hook';

vi.mock('../components/pivot/groups', () => ({ updateGroupBackgrounds: vi.fn() }));

const draw = vi.mocked(updateGroupBackgrounds);
let context: a_group_backgrounds_hook;

beforeEach(() => {
    draw.mockClear();
    context = new a_group_backgrounds_hook();
});
afterEach(() => context.unmount());

describe('when drawing group backgrounds on a ready stage', () => {
    beforeEach(() => context.render({ viewMode: 'grouped', zoomLevel: 2 }));

    it('should draw the backgrounds from the grouping, layout, zoom, colors and view mode', () => {
        draw.mock.calls.length.should.equal(1);
        const [groups, parent, grouping, layout, zoomLevel, cardColors, viewMode] = draw.mock.calls[0];
        (groups === (context.groupsContainer as unknown)).should.equal(true);
        (parent === context.parentContainer).should.equal(true);
        (grouping === context.grouping).should.equal(true);
        (layout === context.layout).should.equal(true);
        zoomLevel.should.equal(2);
        (cardColors === context.cardColors).should.equal(true);
        viewMode.should.equal('grouped');
    });

    it('should flag that the stage needs rendering', () => {
        context.needsRenderRef.current.should.equal(true);
    });

    it('should render the stage', () => {
        context.renderStage.mock.calls[0][0].should.equal(context.app!.stage);
    });
});

describe.each([
    { name: 'the Pixi application is not ready', arrange: () => undefined, pixiReady: false },
    { name: 'there is no groups container', arrange: (c: a_group_backgrounds_hook) => { c.groupsContainer = null; }, pixiReady: true },
    { name: 'there is no parent container', arrange: (c: a_group_backgrounds_hook) => { c.parentContainer = null; }, pixiReady: true },
])('when drawing group backgrounds while $name', ({ arrange, pixiReady }) => {
    beforeEach(() => {
        arrange(context);
        context.render({ pixiReady });
    });

    it('should not draw', () => {
        draw.mock.calls.length.should.equal(0);
    });

    it('should not flag that the stage needs rendering', () => {
        context.needsRenderRef.current.should.equal(false);
    });
});

describe('when drawing group backgrounds without a Pixi application', () => {
    beforeEach(() => {
        context.app = null;
        context.render();
    });

    it('should still draw and flag that the stage needs rendering', () => {
        draw.mock.calls.length.should.equal(1);
        context.needsRenderRef.current.should.equal(true);
    });
});

describe('when drawing group backgrounds with an application that has no renderer', () => {
    beforeEach(() => {
        context.app = { stage: {} };
        context.render();
    });

    it('should still draw and flag that the stage needs rendering', () => {
        draw.mock.calls.length.should.equal(1);
        context.needsRenderRef.current.should.equal(true);
    });
});

describe('when rendering again with nothing changed', () => {
    beforeEach(() => {
        context.render();
        context.render();
    });

    it('should not draw again', () => {
        draw.mock.calls.length.should.equal(1);
    });
});

describe.each([
    { name: 'the color revision', input: { colorRevision: 1 } },
    { name: 'the color overrides', input: { colorOverrides: { cardFill: '#fff' } } },
    { name: 'the zoom level', input: { zoomLevel: 3 } },
    { name: 'the view mode', input: { viewMode: 'collection' as const } },
])('when $name changes', ({ input }) => {
    beforeEach(() => {
        context.render();
        context.render(input);
    });

    it('should draw again', () => {
        draw.mock.calls.length.should.equal(2);
    });
});

describe('when the Pixi application becomes ready', () => {
    beforeEach(() => {
        context.render({ pixiReady: false });
        context.render({ pixiReady: true });
    });

    it('should draw', () => {
        draw.mock.calls.length.should.equal(1);
    });
});
