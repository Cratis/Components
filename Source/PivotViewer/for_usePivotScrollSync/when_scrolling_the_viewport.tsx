// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { syncScrollSprites } from '../components/pivot/syncScrollSprites';
import { a_scroll_sync_hook } from './given/a_scroll_sync_hook';

vi.mock('../components/pivot/syncScrollSprites', () => ({ syncScrollSprites: vi.fn() }));
vi.mock('../components/pivot/sprites', () => ({ createCardSprite: vi.fn(), updateCardContent: vi.fn() }));

const sync = vi.mocked(syncScrollSprites);
let context: a_scroll_sync_hook;

beforeEach(() => {
    sync.mockReset();
    sync.mockReturnValue({ pending: false } as ReturnType<typeof syncScrollSprites>);
    context = new a_scroll_sync_hook();
});
afterEach(() => context.dispose());

describe('when scrolling the viewport', () => {
    beforeEach(() => {
        context.render();
        context.scroll();
    });

    it('should defer the work to the next animation frame', () => {
        context.frames.size.should.equal(1);
        sync.mock.calls.length.should.equal(0);
    });
});

describe('when scrolling the viewport several times before the next frame', () => {
    beforeEach(() => {
        context.render();
        context.scroll();
        context.scroll();
        context.scroll();
    });

    it('should schedule a single frame', () => {
        context.frames.size.should.equal(1);
    });
});

describe('when the scheduled frame runs', () => {
    beforeEach(() => {
        context.render();
        context.scrollTo(40, 15);
        context.runFrame();
    });

    it('should sync the sprites against the stage, viewport and transition state', () => {
        sync.mock.calls.length.should.equal(1);
        const [params, previousLayout] = sync.mock.calls[0];
        (params.root === (context.root as unknown)).should.equal(true);
        (params.groupsContainer === (context.groupsContainer as unknown)).should.equal(true);
        (params.container === context.container).should.equal(true);
        (params.sprites === context.sprites).should.equal(true);
        (params.layout === (context.layout as unknown)).should.equal(true);
        (params.visibleIds === context.visibleIds).should.equal(true);
        (params.items === context.items).should.equal(true);
        (params.transitionSeenIds === context.transitionSeenIdsRef.current).should.equal(true);
        (previousLayout === (context.transitionLayoutRef.current as unknown)).should.equal(true);
    });

    it('should pass the dimensions, pan, zoom, view mode and previous scroll position', () => {
        const [params] = sync.mock.calls[0];
        params.cardWidth.should.equal(120);
        params.cardHeight.should.equal(80);
        params.panX.should.equal(4);
        params.panY.should.equal(6);
        params.zoomLevel.should.equal(1.5);
        params.viewportWidth.should.equal(800);
        params.viewportHeight.should.equal(600);
        params.isViewTransition!.should.equal(true);
        params.viewMode.should.equal('grouped');
        params.prevScrollTop!.should.equal(7);
        params.prevScrollLeft!.should.equal(3);
    });

    it('should remember the scroll position for the next frame', () => {
        context.prevScrollTopRef.current.should.equal(40);
        context.prevScrollLeftRef.current.should.equal(15);
    });

    it('should flag that the stage needs rendering', () => {
        context.needsRenderRef.current.should.equal(true);
    });

    it('should render the stage', () => {
        context.renderStage.mock.calls.should.deep.equal([[context.app!.stage]]);
    });

    it('should not schedule another frame', () => {
        context.frames.size.should.equal(0);
    });

    describe('and the viewport scrolls again', () => {
        beforeEach(() => context.scroll());

        it('should schedule a new frame', () => {
            context.frames.size.should.equal(1);
        });
    });
});

describe('when the scheduled frame runs at the origin', () => {
    beforeEach(() => {
        context.render();
        context.scrollTo(0, 0);
        context.runFrame();
    });

    it('should remember a zero scroll position', () => {
        context.prevScrollTopRef.current.should.equal(0);
        context.prevScrollLeftRef.current.should.equal(0);
    });
});

describe('when sprite creation is deferred to a later frame', () => {
    beforeEach(() => {
        sync.mockReturnValueOnce({ pending: true } as ReturnType<typeof syncScrollSprites>);
        context.render();
        context.scroll();
        context.runFrame();
    });

    it('should continue on the next frame', () => {
        context.frames.size.should.equal(1);
    });

    it('should not schedule more frames while scrolling', () => {
        context.scroll();
        context.frames.size.should.equal(1);
    });

    describe('and the next frame completes the work', () => {
        beforeEach(() => context.runFrame());

        it('should sync again and stop', () => {
            sync.mock.calls.length.should.equal(2);
            context.frames.size.should.equal(0);
        });
    });
});

describe('when syncing the sprites fails', () => {
    const failure = new Error('sync failed');
    let logged: unknown[][];

    beforeEach(() => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        sync.mockImplementationOnce(() => { throw failure; });
        context.render();
        context.scroll();
        context.runFrame();
        logged = error.mock.calls;
    });

    it('should log the failure', () => {
        logged.should.deep.equal([['[PivotCanvas] processScroll error', failure]]);
    });

    it('should not flag that the stage needs rendering', () => {
        context.needsRenderRef.current.should.equal(false);
    });

    it('should schedule again on the next scroll', () => {
        context.scroll();
        context.frames.size.should.equal(1);
    });
});

describe('when the frame runs with an application that has no renderer', () => {
    beforeEach(() => {
        context.app = { stage: {} };
        context.render();
        context.scroll();
        context.runFrame();
    });

    it('should still flag that the stage needs rendering', () => {
        context.needsRenderRef.current.should.equal(true);
    });
});

describe('when listening for scrolling', () => {
    let options: unknown;

    beforeEach(() => {
        const listen = vi.spyOn(context.container!, 'addEventListener');
        context.render();
        options = listen.mock.calls.find((call) => call[0] === 'scroll')?.[2];
    });

    it('should listen passively', () => {
        options!.should.deep.equal({ passive: true });
    });
});

describe.each([
    { name: 'the Pixi application is not ready', arrange: () => undefined, input: { pixiReady: false } },
    { name: 'there is no container ref', arrange: () => undefined, input: { withoutContainerRef: true } },
    { name: 'there is no container', arrange: () => undefined, input: { withoutContainer: true } },
    { name: 'there is no Pixi application', arrange: (c: a_scroll_sync_hook) => { c.app = null; }, input: {} },
    { name: 'there is no root container', arrange: (c: a_scroll_sync_hook) => { c.root = null; }, input: {} },
])('when scrolling while $name', ({ arrange, input }) => {
    beforeEach(() => {
        arrange(context);
        context.render(input);
        context.scroll();
    });

    it('should not schedule any work', () => {
        context.frames.size.should.equal(0);
    });
});

describe('when unmounting with a frame scheduled', () => {
    let scheduled: number;

    beforeEach(() => {
        context.render();
        context.scroll();
        [scheduled] = [...context.frames.keys()];
        context.unmount();
        context.scroll();
    });

    it('should cancel the scheduled frame', () => {
        context.cancelledFrames.should.deep.equal([scheduled]);
    });

    it('should stop listening for scrolling', () => {
        context.frames.size.should.equal(0);
    });
});

describe('when a dependency changes with a frame scheduled', () => {
    let scheduled: number;

    beforeEach(() => {
        context.render({ selectedId: 'a' });
        context.scroll();
        [scheduled] = [...context.frames.keys()];
        context.render({ selectedId: 'b' });
    });

    it('should cancel the scheduled frame', () => {
        context.cancelledFrames.should.deep.equal([scheduled]);
    });

    it('should keep listening for scrolling', () => {
        context.scroll();
        context.frames.size.should.equal(1);
    });
});
