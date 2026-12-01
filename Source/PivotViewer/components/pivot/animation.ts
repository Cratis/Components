// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { CardSprite } from './constants';
import type * as PIXI from 'pixi.js';

const threshold = 0.5;
const DURATION = 600; // ms

// Ease out cubic: 1 - (1-t)^3
const easeOutCubic = (progress: number) => 1 - Math.pow(1 - progress, 3);

function interpolateFromStart(sprite: CardSprite, t: number) {
  if (sprite.startX === undefined || sprite.startY === undefined) return;
  sprite.currentX = sprite.startX + (sprite.targetX - sprite.startX) * t;
  sprite.currentY = sprite.startY + (sprite.targetY - sprite.startY) * t;
}

function finishTimedAnimation(sprite: CardSprite) {
  sprite.currentX = sprite.targetX;
  sprite.currentY = sprite.targetY;
  delete sprite.animationStartTime;
  delete sprite.animationDelay;
  delete sprite.startX;
  delete sprite.startY;
}

// Handle explicit time-based animation (view transitions)
function advanceTimedAnimation(sprite: CardSprite, animationStartTime: number, now: number) {
  const elapsed = now - animationStartTime;
  const delay = sprite.animationDelay || 0;

  if (elapsed < delay) return true;

  const progress = Math.min(1, (elapsed - delay) / DURATION);
  interpolateFromStart(sprite, easeOutCubic(progress));
  sprite.container.position.set(sprite.currentX, sprite.currentY);

  if (progress < 1) return true;

  // Animation finished, clean up
  finishTimedAnimation(sprite);
  return false;
}

function advanceEasedAnimation(sprite: CardSprite, shouldAnimate: boolean, animationSpeed: number) {
  const dx = sprite.targetX - sprite.currentX;
  const dy = sprite.targetY - sprite.currentY;
  const distance = Math.sqrt(dx * dx + dy * dy);

  if (shouldAnimate && distance > threshold) {
    sprite.currentX += dx * animationSpeed;
    sprite.currentY += dy * animationSpeed;
    sprite.container.position.set(sprite.currentX, sprite.currentY);
    return true;
  }

  if (distance > 0) {
    sprite.currentX = sprite.targetX;
    sprite.currentY = sprite.targetY;
    sprite.container.position.set(sprite.currentX, sprite.currentY);
  }
  return false;
}

export function updatePositions(sprites: Map<unknown, CardSprite>, isViewTransitionRef: { current: boolean }, animationSpeed = 0.15) {
  let isAnimating = false;
  const shouldAnimate = isViewTransitionRef.current;
  const now = Date.now();

  for (const sprite of sprites.values()) {
    const spriteIsAnimating = sprite.animationStartTime !== undefined
      ? advanceTimedAnimation(sprite, sprite.animationStartTime, now)
      : advanceEasedAnimation(sprite, shouldAnimate, animationSpeed);
    if (spriteIsAnimating) isAnimating = true;
  }

  if (!isAnimating && isViewTransitionRef.current) {
    isViewTransitionRef.current = false;
  }

  return isAnimating;
}

export function startAnimationLoop(
  refs: {
    mountedRef: { current: boolean };
    appRef: { current: PIXI.Application | null };
    animationFrameRef: { current: number };
    isAnimatingRef: { current: boolean };
    needsRenderRef: { current: boolean };
    spritesRef: { current: Map<unknown, CardSprite> };
    isViewTransitionRef: { current: boolean };
    onTransitionComplete?: () => void;
    syncVisibility?: () => void;
  },
  animationSpeed = 0.15,
) {
  const { mountedRef, appRef, animationFrameRef, isAnimatingRef, needsRenderRef, spritesRef, isViewTransitionRef, onTransitionComplete, syncVisibility } = refs;

  const completeTransition = () => {
    syncVisibility?.();
    onTransitionComplete?.();
  };

  const render = () => {
    appRef.current?.renderer.render(appRef.current.stage);
    needsRenderRef.current = false;
  };

  const animate = () => {
    if (!mountedRef.current) return;

    const wasTransitioning = isViewTransitionRef.current;
    const stillAnimating = updatePositions(spritesRef.current, isViewTransitionRef, animationSpeed);
    if (wasTransitioning && !isViewTransitionRef.current) completeTransition();

    if (stillAnimating || needsRenderRef.current) render();

    if (stillAnimating) {
      animationFrameRef.current = requestAnimationFrame(animate);
    } else {
      isAnimatingRef.current = false;
    }
  };

  // Always restart animation when called to ensure animations continue
  // Cancel any existing animation frame and start fresh
  if (animationFrameRef.current) {
    cancelAnimationFrame(animationFrameRef.current);
  }
  isAnimatingRef.current = true;
  animate();
}
