// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { a_moving_sprite, an_animation_loop, type AnAnimationLoop } from './given/an_animation_loop';

describe('when starting the animation loop', () => {
    let loop: AnAnimationLoop;

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe('after the view unmounted with a frame pending', () => {
        beforeEach(() => {
            loop = an_animation_loop();
            loop.refs.mountedRef.current = false;
            loop.refs.animationFrameRef.current = 7;
            loop.refs.needsRenderRef.current = true;
            loop.start();
        });

        it('should only cancel the pending frame', () => loop.log.should.deep.equal(['cancel 7']));
        it('should be marked animating', () => loop.refs.isAnimatingRef.current.should.be.true);
        it('should leave the render pending', () => loop.refs.needsRenderRef.current.should.be.true);
    });

    describe('with nothing to move or render', () => {
        beforeEach(() => {
            loop = an_animation_loop();
            loop.refs.isAnimatingRef.current = true;
            loop.start();
        });

        it('should do nothing', () => loop.log.should.be.empty);
        it('should no longer be marked animating', () => loop.refs.isAnimatingRef.current.should.be.false);
    });

    describe('with a render pending', () => {
        beforeEach(() => {
            loop = an_animation_loop();
            loop.refs.needsRenderRef.current = true;
            loop.start();
        });

        it('should render the stage once', () => loop.log.should.deep.equal(['render stage']));
        it('should clear the pending render', () => loop.refs.needsRenderRef.current.should.be.false);
        it('should no longer be marked animating', () => loop.refs.isAnimatingRef.current.should.be.false);
    });

    describe('with a render pending and no application', () => {
        beforeEach(() => {
            loop = an_animation_loop(false);
            loop.refs.needsRenderRef.current = true;
            loop.start();
        });

        it('should do nothing', () => loop.log.should.be.empty);
        it('should clear the pending render', () => loop.refs.needsRenderRef.current.should.be.false);
    });

    describe('with a card moving in a view transition', () => {
        beforeEach(() => {
            loop = an_animation_loop();
            loop.refs.spritesRef.current.set(1, a_moving_sprite());
            loop.refs.isViewTransitionRef.current = true;
            loop.start();
        });

        it('should render and ask for the next frame', () => loop.log.should.deep.equal(['render stage', 'request 1']));
        it('should hold on to the next frame', () => loop.refs.animationFrameRef.current.should.equal(41));
        it('should be marked animating', () => loop.refs.isAnimatingRef.current.should.be.true);
        it('should not complete the transition', () => loop.refs.isViewTransitionRef.current.should.be.true);

        describe('and the next frame comes', () => {
            beforeEach(() => {
                loop.frames[0](0);
            });

            it('should render and ask for another frame', () =>
                loop.log.should.deep.equal(['render stage', 'request 1', 'render stage', 'request 2']));
            it('should hold on to the newest frame', () => loop.refs.animationFrameRef.current.should.equal(42));
        });

        describe('and the view unmounts before the next frame', () => {
            beforeEach(() => {
                loop.refs.mountedRef.current = false;
                loop.frames[0](0);
            });

            it('should stop', () => loop.log.should.deep.equal(['render stage', 'request 1']));
        });
    });

    describe('with a view transition that settles in this frame and a render pending', () => {
        beforeEach(() => {
            loop = an_animation_loop();
            loop.refs.isViewTransitionRef.current = true;
            loop.refs.needsRenderRef.current = true;
            loop.refs.animationFrameRef.current = 3;
            loop.start();
        });

        it('should sync visibility, complete the transition and then render', () =>
            loop.log.should.deep.equal(['cancel 3', 'sync visibility', 'transition complete', 'render stage']));
        it('should end the view transition', () => loop.refs.isViewTransitionRef.current.should.be.false);
    });

    describe('with a view transition that settles and no listeners', () => {
        beforeEach(() => {
            loop = an_animation_loop();
            loop.refs.isViewTransitionRef.current = true;
            loop.refs.onTransitionComplete = undefined;
            loop.refs.syncVisibility = undefined;
            loop.start();
        });

        it('should do nothing', () => loop.log.should.be.empty);
        it('should end the view transition', () => loop.refs.isViewTransitionRef.current.should.be.false);
    });
});
