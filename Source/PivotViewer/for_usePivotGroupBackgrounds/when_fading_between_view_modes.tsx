// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { a_group_backgrounds_hook } from './given/a_group_backgrounds_hook';

vi.mock('../components/pivot/groups', () => ({ updateGroupBackgrounds: vi.fn() }));

let context: a_group_backgrounds_hook;

beforeEach(() => { context = new a_group_backgrounds_hook(); });
afterEach(() => context.unmount());

describe('when fading out to the collection view', () => {
    let renderedBeforeFading: number;

    beforeEach(() => {
        context.groupsContainer = { alpha: 1 };
        context.render({ viewMode: 'collection' });
        renderedBeforeFading = context.renderCount;
    });

    it('should leave the alpha alone until the first frame', () => {
        context.groupsContainer!.alpha!.should.equal(1);
        context.frames.length.should.equal(1);
    });

    describe('and half the duration has passed', () => {
        beforeEach(() => context.runFrame(100));

        it('should ease the alpha towards transparent', () => {
            context.groupsContainer!.alpha!.should.equal(0.25);
        });

        it('should render the stage', () => {
            context.renderCount.should.equal(renderedBeforeFading + 1);
        });

        it('should schedule another frame', () => {
            context.frames.length.should.equal(1);
        });
    });

    describe('and the full duration has passed', () => {
        beforeEach(() => {
            context.runFrame(100);
            context.runFrame(250);
        });

        it('should end fully transparent', () => {
            context.groupsContainer!.alpha!.should.equal(0);
        });

        it('should not schedule another frame', () => {
            context.frames.length.should.equal(0);
        });
    });
});

describe('when fading in to the grouped view', () => {
    beforeEach(() => {
        context.groupsContainer = { alpha: 0 };
        context.render({ viewMode: 'grouped' });
        context.runFrame(50);
    });

    it('should ease the alpha towards opaque', () => {
        context.groupsContainer!.alpha!.should.equal(0.4375);
    });
});

describe('when fading a groups container without an alpha', () => {
    beforeEach(() => {
        context.groupsContainer = {};
        context.render({ viewMode: 'collection' });
        context.runFrame(100);
    });

    it('should fade as if it started opaque', () => {
        context.groupsContainer!.alpha!.should.equal(0.25);
    });
});

describe('when the alpha is already within reach of the target', () => {
    beforeEach(() => {
        context.groupsContainer = { alpha: 0.995 };
        context.render({ viewMode: 'grouped' });
    });

    it('should snap to the target', () => {
        context.groupsContainer!.alpha!.should.equal(1);
    });

    it('should not animate', () => {
        context.frames.length.should.equal(0);
    });
});

describe.each([
    { name: 'there is no groups container', arrange: (c: a_group_backgrounds_hook) => { c.groupsContainer = null; } },
    { name: 'there is no Pixi application', arrange: (c: a_group_backgrounds_hook) => { c.app = null; } },
])('when fading while $name', ({ arrange }) => {
    beforeEach(() => {
        arrange(context);
        context.render({ viewMode: 'collection' });
    });

    it('should not animate', () => {
        context.frames.length.should.equal(0);
    });
});

describe('when there is no Pixi application', () => {
    beforeEach(() => {
        context.groupsContainer = { alpha: 1 };
        context.app = null;
        context.render({ viewMode: 'collection' });
    });

    it('should leave the alpha alone', () => {
        context.groupsContainer!.alpha!.should.equal(1);
    });
});

describe('when fading with an application that has no renderer', () => {
    beforeEach(() => {
        context.app = { stage: {} };
        context.render({ viewMode: 'collection' });
        context.runFrame(100);
    });

    it('should still ease the alpha', () => {
        context.groupsContainer!.alpha!.should.equal(0.25);
    });
});

describe('when rendering again in the same view mode', () => {
    beforeEach(() => {
        context.render({ viewMode: 'collection' });
        context.render({ viewMode: 'collection', colorRevision: 1 });
    });

    it('should not start another fade', () => {
        context.frames.length.should.equal(1);
    });
});

describe('when unmounting while a fade is running', () => {
    let renderedBeforeUnmount: number;

    beforeEach(() => {
        context.groupsContainer = { alpha: 1 };
        context.render({ viewMode: 'collection' });
        context.runFrame(100);
        renderedBeforeUnmount = context.renderCount;
        context.unmount();
    });

    it('should cancel the scheduled frame', () => {
        context.frames.length.should.equal(0);
    });

    it('should not write the alpha or render any more', () => {
        context.groupsContainer!.alpha!.should.equal(0.25);
        context.renderCount.should.equal(renderedBeforeUnmount);
    });
});

describe('when switching the view mode while a fade is running', () => {
    beforeEach(() => {
        context.groupsContainer = { alpha: 1 };
        context.render({ viewMode: 'collection' });
        context.runFrame(100);
        context.render({ viewMode: 'grouped' });
    });

    it('should replace the running fade with a single new one', () => {
        context.cancelledFrames.should.equal(1);
        context.frames.length.should.equal(1);
    });
});
