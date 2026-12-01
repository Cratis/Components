// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import sinon from 'sinon';
import { updatePositions } from '../components/pivot/animation';
import { a_sprite, sprites_of, type RecordingSprite } from './given/a_sprite';

describe('when animating on a timeline', () => {
    const now = 10_000;
    let clock: sinon.SinonFakeTimers;
    let sprite: RecordingSprite;
    let transition: { current: boolean };
    let animating: boolean;

    beforeEach(() => {
        clock = sinon.useFakeTimers({ now });
        transition = { current: true };
    });

    afterEach(() => {
        clock.restore();
    });

    describe('and the delay has not passed', () => {
        beforeEach(() => {
            sprite = a_sprite({ animationStartTime: now - 100, animationDelay: 200, startX: 0, startY: 0, targetX: 100, targetY: 200, currentX: 4, currentY: 8 });
            animating = updatePositions(sprites_of(sprite), transition);
        });

        it('should still be animating', () => animating.should.be.true);
        it('should not place the card', () => sprite.placements.should.be.empty);
        it('should not move the card', () => [sprite.currentX, sprite.currentY].should.deep.equal([4, 8]));
        it('should keep the timeline', () => sprite.animationStartTime!.should.equal(now - 100));
        it('should stay in the view transition', () => transition.current.should.be.true);
    });

    describe('and it is half way with a start position', () => {
        beforeEach(() => {
            sprite = a_sprite({ animationStartTime: now - 400, animationDelay: 100, startX: 0, startY: 0, targetX: 100, targetY: 200 });
            animating = updatePositions(sprites_of(sprite), transition);
        });

        it('should still be animating', () => animating.should.be.true);
        it('should ease out along the path', () => [sprite.currentX, sprite.currentY].should.deep.equal([87.5, 175]));
        it('should place the card where it moved', () => sprite.placements.should.deep.equal([[87.5, 175]]));
        it('should keep the timeline', () => [sprite.animationStartTime, sprite.animationDelay, sprite.startX, sprite.startY].should.deep.equal([now - 400, 100, 0, 0]));
    });

    describe('and it is half way without a start position or delay', () => {
        beforeEach(() => {
            sprite = a_sprite({ animationStartTime: now - 300, targetX: 100, targetY: 200, currentX: 4, currentY: 8 });
            animating = updatePositions(sprites_of(sprite), transition);
        });

        it('should still be animating', () => animating.should.be.true);
        it('should not move the card', () => [sprite.currentX, sprite.currentY].should.deep.equal([4, 8]));
        it('should place the card where it is', () => sprite.placements.should.deep.equal([[4, 8]]));
    });

    describe('and it has run its course', () => {
        beforeEach(() => {
            sprite = a_sprite({ animationStartTime: now - 700, animationDelay: 100, startX: 0, startY: 0, targetX: 100, targetY: 200 });
            animating = updatePositions(sprites_of(sprite), transition);
        });

        it('should no longer be animating', () => animating.should.be.false);
        it('should rest at the target', () => [sprite.currentX, sprite.currentY].should.deep.equal([100, 200]));
        it('should place the card at the target', () => sprite.placements.should.deep.equal([[100, 200]]));
        it.each(['animationStartTime', 'animationDelay', 'startX', 'startY'])('should forget %s', field => { (field in sprite).should.be.false; });
        it('should end the view transition', () => transition.current.should.be.false);
    });

    describe('and it has run its course without a start position', () => {
        beforeEach(() => {
            sprite = a_sprite({ animationStartTime: now - 600, targetX: 100, targetY: 200, currentX: 4, currentY: 8 });
            animating = updatePositions(sprites_of(sprite), transition);
        });

        it('should place the card where it was', () => sprite.placements.should.deep.equal([[4, 8]]));
        it('should rest at the target', () => [sprite.currentX, sprite.currentY].should.deep.equal([100, 200]));
    });

    describe('and another card is still on its way', () => {
        let finished: RecordingSprite;

        beforeEach(() => {
            finished = a_sprite({ animationStartTime: now - 700, targetX: 100, targetY: 200 });
            sprite = a_sprite({ animationStartTime: now - 300, startX: 0, startY: 0, targetX: 100, targetY: 200 });
            animating = updatePositions(sprites_of(finished, sprite), transition);
        });

        it('should still be animating', () => animating.should.be.true);
        it('should finish the card that ran its course', () => ('animationStartTime' in finished).should.be.false);
        it('should move the card on its way', () => sprite.placements.should.deep.equal([[87.5, 175]]));
        it('should stay in the view transition', () => transition.current.should.be.true);
    });
});
