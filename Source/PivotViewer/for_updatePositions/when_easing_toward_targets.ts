// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { updatePositions } from '../components/pivot/animation';
import { a_sprite, sprites_of, type RecordingSprite } from './given/a_sprite';

describe('when easing toward targets', () => {
    let sprite: RecordingSprite;
    let transition: { current: boolean };
    let animating: boolean;

    describe('during a view transition and far from the target', () => {
        beforeEach(() => {
            transition = { current: true };
            sprite = a_sprite({ targetX: 100, targetY: -40 });
            animating = updatePositions(sprites_of(sprite), transition);
        });

        it('should still be animating', () => animating.should.be.true);
        it('should move part of the way', () => [sprite.currentX, sprite.currentY].should.deep.equal([15, -6]));
        it('should place the card where it moved', () => sprite.placements.should.deep.equal([[15, -6]]));
        it('should stay in the view transition', () => transition.current.should.be.true);
    });

    describe('during a view transition at a given speed', () => {
        beforeEach(() => {
            transition = { current: true };
            sprite = a_sprite({ targetX: 100, targetY: 40 });
            animating = updatePositions(sprites_of(sprite), transition, 0.5);
        });

        it('should move by that share of the way', () => [sprite.currentX, sprite.currentY].should.deep.equal([50, 20]));
    });

    describe('during a view transition and at the threshold', () => {
        beforeEach(() => {
            transition = { current: true };
            sprite = a_sprite({ targetX: 0.3, targetY: 0.4, currentX: 0, currentY: 0 });
            animating = updatePositions(sprites_of(sprite), transition);
        });

        it('should no longer be animating', () => animating.should.be.false);
        it('should snap to the target', () => sprite.placements.should.deep.equal([[0.3, 0.4]]));
        it('should end the view transition', () => transition.current.should.be.false);
    });

    describe('outside a view transition', () => {
        beforeEach(() => {
            transition = { current: false };
            sprite = a_sprite({ targetX: 100, targetY: -40 });
            animating = updatePositions(sprites_of(sprite), transition);
        });

        it('should not be animating', () => animating.should.be.false);
        it('should snap to the target', () => [sprite.currentX, sprite.currentY].should.deep.equal([100, -40]));
        it('should place the card at the target', () => sprite.placements.should.deep.equal([[100, -40]]));
        it('should stay out of the view transition', () => transition.current.should.be.false);
    });

    describe('already at the target', () => {
        beforeEach(() => {
            transition = { current: true };
            sprite = a_sprite({ targetX: 7, targetY: 9, currentX: 7, currentY: 9 });
            animating = updatePositions(sprites_of(sprite), transition);
        });

        it('should not be animating', () => animating.should.be.false);
        it('should not place the card', () => sprite.placements.should.be.empty);
        it('should end the view transition', () => transition.current.should.be.false);
    });
});
