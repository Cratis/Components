// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { clamp, lerp } from './interpolation';

export type EasingFunction = (t: number) => number;

export const easeOutCubic: EasingFunction = (t: number) => 1 - Math.pow(1 - t, 3);

export interface ZoomAnimationParams {
  startZoom: number;
  targetZoom: number;
  duration?: number;
  easing?: EasingFunction;
}

export interface ScrollAnimationParams {
  targetScrollLeft: number;
  targetScrollTop: number;
}

export interface ZoomScrollAnimationParams extends ZoomAnimationParams, ScrollAnimationParams {
  container: HTMLElement;
  cardPosition?: { x: number; y: number; width: number; height: number } | null;
  targetCardPosition?: { x: number; y: number; width: number; height: number } | null;
  getCardPositionAtZoom?: (zoom: number) => { x: number; y: number; width: number; height: number } | null;
  getLayoutSizeAtZoom?: (zoom: number) => { width: number; height: number };
  spacer?: HTMLElement | null;
  onUpdate: (zoom: number) => void;
  onComplete?: () => void;
  startScrollLeft?: number; // Optional explicit start scroll
  startScrollTop?: number; // Optional explicit start scroll
}

type CardRect = { x: number; y: number; width: number; height: number };
type Point = { x: number; y: number };
type AnimationFrame = { zoom: number; easedProgress: number };

const centerAt = (position: Point, card: CardRect, zoom: number): Point => ({
  x: position.x * zoom + (card.width * zoom) / 2,
  y: position.y * zoom + (card.height * zoom) / 2,
});

const resizeSpacer = (params: ZoomScrollAnimationParams, zoom: number) => {
  const { spacer, getLayoutSizeAtZoom } = params;
  if (!spacer || !getLayoutSizeAtZoom) return;
  const size = getLayoutSizeAtZoom(zoom);
  if (!size) return;
  spacer.style.width = `${size.width * zoom}px`;
  spacer.style.height = `${size.height * zoom}px`;
};

const cardPositionAt = (
  params: ZoomScrollAnimationParams,
  card: CardRect,
  { zoom, easedProgress }: AnimationFrame,
): Point => {
  const { getCardPositionAtZoom, targetCardPosition } = params;
  if (getCardPositionAtZoom) {
    return getCardPositionAtZoom(zoom) ?? card;
  }
  // Interpolate card position if target is provided (for layouts that change with zoom)
  if (!targetCardPosition) return card;
  return {
    x: lerp(card.x, targetCardPosition.x, easedProgress),
    y: lerp(card.y, targetCardPosition.y, easedProgress),
  };
};

const maxScrollAt = (params: ZoomScrollAnimationParams, zoom: number): Point => {
  const { container, getLayoutSizeAtZoom } = params;
  // If we have explicit layout size, use it for clamping to avoid DOM sync issues
  const size = getLayoutSizeAtZoom?.(zoom);
  if (size) {
    return {
      x: Math.max(0, size.width * zoom - container.clientWidth),
      y: Math.max(0, size.height * zoom - container.clientHeight),
    };
  }
  return {
    x: container.scrollWidth - container.clientWidth,
    y: container.scrollHeight - container.clientHeight,
  };
};

const scrollToKeepCardInView = (
  params: ZoomScrollAnimationParams,
  card: CardRect,
  startCardScreen: Point,
  frame: AnimationFrame,
) => {
  const { container, targetCardPosition, targetZoom, targetScrollLeft, targetScrollTop } = params;
  const { zoom, easedProgress } = frame;
  // Calculate where the card center is at current zoom
  const currentCenter = centerAt(cardPositionAt(params, card, frame), card, zoom);

  // Calculate where the card center will be at the end of animation (relative to viewport)
  const endCenter = centerAt(targetCardPosition ?? card, card, targetZoom);
  const endCardScreenX = endCenter.x - targetScrollLeft;
  const endCardScreenY = endCenter.y - targetScrollTop;

  // Interpolate the desired screen position, then scroll so the card sits there
  const neededScrollLeft = currentCenter.x - lerp(startCardScreen.x, endCardScreenX, easedProgress);
  const neededScrollTop = currentCenter.y - lerp(startCardScreen.y, endCardScreenY, easedProgress);

  const maxScroll = maxScrollAt(params, zoom);
  container.scrollLeft = clamp(neededScrollLeft, maxScroll.x);
  container.scrollTop = clamp(neededScrollTop, maxScroll.y);
};

const finish = (params: ZoomScrollAnimationParams) => {
  const { container } = params;
  container.style.scrollBehavior = '';
  container.scrollLeft = params.targetScrollLeft;
  container.scrollTop = params.targetScrollTop;
  params.onComplete?.();
};

/**
 * Animate zoom and scroll together, keeping a specific element centered
 */
export function animateZoomAndScroll(params: ZoomScrollAnimationParams): () => void {
  const {
    container,
    cardPosition,
    startZoom,
    targetZoom,
    targetScrollLeft,
    targetScrollTop,
    duration = 300,
    easing = easeOutCubic,
    onUpdate,
  } = params;
  container.style.scrollBehavior = 'auto';

  let startTime: number | null = null;
  let rafId: number | null = null;

  // Capture start scroll if not provided
  const initialScrollLeft = params.startScrollLeft ?? container.scrollLeft;
  const initialScrollTop = params.startScrollTop ?? container.scrollTop;

  // Calculate initial center point relative to viewport
  const startCenter = cardPosition ? centerAt(cardPosition, cardPosition, startZoom) : { x: 0, y: 0 };
  const startCardScreen = { x: startCenter.x - initialScrollLeft, y: startCenter.y - initialScrollTop };

  const animate = (timestamp: number) => {
    startTime ??= timestamp;

    const progress = Math.min(1, (timestamp - startTime) / duration);
    const easedProgress = easing(progress);
    const currentZoom = lerp(startZoom, targetZoom, easedProgress);

    // Update spacer size synchronously if possible
    resizeSpacer(params, currentZoom);
    onUpdate(currentZoom);

    if (cardPosition) {
      scrollToKeepCardInView(params, cardPosition, startCardScreen, { zoom: currentZoom, easedProgress });
    } else {
      // If no card position, just interpolate scroll position from the captured start
      container.scrollLeft = lerp(initialScrollLeft, targetScrollLeft, easedProgress);
      container.scrollTop = lerp(initialScrollTop, targetScrollTop, easedProgress);
    }

    if (progress < 1) {
      rafId = requestAnimationFrame(animate);
    } else {
      finish(params);
    }
  };

  rafId = requestAnimationFrame(animate);

  return () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      container.style.scrollBehavior = '';
    }
  };
}

/**
 * Calculate scroll position to center a card in viewport, accounting for detail panel
 */
export interface CenterScrollViewport {
  /** The width the detail panel covers on the right of the viewport. */
  detailPanelWidth?: number;
  /** The unzoomed height of the content, used to clamp the scroll range. */
  totalHeight?: number;
}

export function calculateCenterScrollPosition(
  container: HTMLElement,
  cardPosition: { x: number; y: number; width: number; height: number },
  zoomLevel: number,
  { detailPanelWidth = 0, totalHeight }: CenterScrollViewport = {}
): { scrollLeft: number; scrollTop: number } {
  const cardCenterX = cardPosition.x * zoomLevel + (cardPosition.width * zoomLevel) / 2;
  const cardCenterY = cardPosition.y * zoomLevel + (cardPosition.height * zoomLevel) / 2;
  const cardBottomY = (cardPosition.y + cardPosition.height) * zoomLevel;

  const availableWidth = container.clientWidth - detailPanelWidth;
  const targetX = availableWidth / 2;
  
  // For vertical centering, prefer putting the card center at viewport center.
  // But ensure the card bottom stays visible (at least 20% from viewport bottom).
  const viewportHeight = container.clientHeight;
  const targetYCenter = viewportHeight / 2;
  const targetYForBottom = viewportHeight * 0.7; // Card center should be at most 70% down

  const scrollLeft = Math.max(0, cardCenterX - targetX);
  
  // Calculate scroll needed to center the card
  const scrollTopForCenter = cardCenterY - targetYCenter;
  
  // Calculate scroll that ensures card bottom is visible with some margin
  const scrollTopForBottomVisible = cardBottomY - viewportHeight + 50; // 50px margin from bottom
  
  // If centering would push the card bottom out of view, use the bottom-visible scroll
  let scrollTop = scrollTopForCenter;
  if (scrollTopForCenter > scrollTopForBottomVisible + (cardPosition.height * zoomLevel / 2)) {
    // Card is near bottom of content, adjust to keep it visible
    scrollTop = Math.max(0, cardCenterY - targetYForBottom);
  }
  
  scrollTop = Math.max(0, scrollTop);

  // If totalHeight is provided, clamp to valid scroll range
  if (totalHeight) {
    const contentHeight = totalHeight * zoomLevel;
    const maxScrollTop = Math.max(0, contentHeight - viewportHeight);
    scrollTop = Math.min(scrollTop, maxScrollTop);
  }

  return { scrollLeft, scrollTop };
}

/**
 * Smooth scroll to position
 */
export function smoothScrollTo(
  container: HTMLElement,
  scrollLeft: number,
  scrollTop: number,
  smooth: boolean = true
): void {
  container.scrollTo({
    left: scrollLeft,
    top: scrollTop,
    behavior: smooth ? 'smooth' : 'auto',
  });
}
