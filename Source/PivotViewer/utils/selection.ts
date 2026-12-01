// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { animateZoomAndScroll, calculateCenterScrollPosition, smoothScrollTo } from './animations';
import { ZOOM_MAX, MIN_ZOOM_ON_SELECT, ZOOM_MULTIPLIER, DETAIL_PANEL_WIDTH } from './constants';
import type { ViewMode } from '../components/Toolbar';

export interface SelectionState {
  zoom: number;
  scrollLeft: number;
  scrollTop: number;
}

export interface CardClickHandlerParams<TItem> {
  item: TItem;
  itemId: string | number;
  selectedItemId: string | number | null;
  container: HTMLElement;
  cardPosition: { x: number; y: number; width: number; height: number } | null;
  targetCardPosition?: { x: number; y: number; width: number; height: number } | null;
  getCardPositionAtZoom?: (zoom: number) => { x: number; y: number; width: number; height: number } | null;
  getLayoutSizeAtZoom?: (zoom: number) => { width: number; height: number };
  spacer?: HTMLElement | null;
  viewMode: ViewMode;
  zoomLevel: number;
  totalHeight?: number;
  preSelectionState: SelectionState | null;
  startScrollPosition?: { x: number; y: number };
  setZoomLevel: (zoom: number) => void;
  setIsZooming: (isZooming: boolean) => void;
  setSelectedItem: (item: TItem | null) => void;
  setPreSelectionState: (state: SelectionState | null) => void;
}

/**
 * Compare two item IDs handling type coercion (string vs number)
 */
function isSameItemId(id1: string | number | null, id2: string | number | null): boolean {
  if (id1 === null || id2 === null) return false;
  // Strict equality
  if (id1 === id2) return true;
  // Compare as strings to handle number/string mismatches
  return String(id1) === String(id2);
}

/**
 * Handle card click for selection with zoom and scroll animation
 */
export function handleCardSelection<TItem>({
  itemId,
  selectedItemId,
  container,
  cardPosition,
  targetCardPosition,
  getCardPositionAtZoom,
  getLayoutSizeAtZoom,
  spacer,
  viewMode,
  zoomLevel,
  totalHeight,
  preSelectionState,
  startScrollPosition,
  setZoomLevel,
  setIsZooming,
  setSelectedItem,
  setPreSelectionState,
  item,
}: CardClickHandlerParams<TItem>): void {
  // Clicking the same card - deselect (using type-coerced comparison)
  if (isSameItemId(selectedItemId, itemId)) {
    deselectCard({
      container,
      cardPosition,
      targetCardPosition,
      getCardPositionAtZoom,
      getLayoutSizeAtZoom,
      spacer,
      viewMode,
      zoomLevel,
      preSelectionState,
      setZoomLevel,
      setIsZooming,
      setSelectedItem,
      setPreSelectionState,
    });
    return;
  }

  // First selection - save state and zoom in
  const isFirstSelection = selectedItemId === null;

  if (isFirstSelection) {
    setPreSelectionState({
      zoom: zoomLevel,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop,
    });
  }

  setSelectedItem(item);

  if (isFirstSelection && viewMode !== 'collection') {
    // First selection in grouped mode: animate zoom and scroll
    zoomAndCenterCard({
      container,
      cardPosition,
      targetCardPosition,
      getCardPositionAtZoom,
      getLayoutSizeAtZoom,
      spacer,
      itemId,
      zoomLevel,
      totalHeight,
      startScrollPosition,
      setZoomLevel,
      setIsZooming,
    });
    return;
  }

  // Collection mode and subsequent selections: animate the scroll to center the card (no zoom change)
  const detailPanelWidth = viewMode === 'collection' ? 0 : DETAIL_PANEL_WIDTH;
  centerCardAtCurrentZoom({ container, cardPosition, zoomLevel, totalHeight, setZoomLevel, setIsZooming }, detailPanelWidth);
}

interface CenterAtCurrentZoomParams {
  container: HTMLElement;
  cardPosition: { x: number; y: number; width: number; height: number } | null;
  zoomLevel: number;
  totalHeight?: number;
  setZoomLevel: (zoom: number) => void;
  setIsZooming: (isZooming: boolean) => void;
}

/**
 * Animate the scroll to center a card without changing the zoom
 */
function centerCardAtCurrentZoom(
  { container, cardPosition, zoomLevel, totalHeight, setZoomLevel, setIsZooming }: CenterAtCurrentZoomParams,
  detailPanelWidth: number
): void {
  if (!cardPosition) return;

  setIsZooming(true);
  const { scrollLeft, scrollTop } = calculateCenterScrollPosition(container, cardPosition, zoomLevel, { detailPanelWidth, totalHeight });
  animateZoomAndScroll({
    container,
    cardPosition,
    startZoom: zoomLevel,
    targetZoom: zoomLevel,
    targetScrollLeft: scrollLeft,
    targetScrollTop: scrollTop,
    onUpdate: setZoomLevel,
    onComplete: () => setIsZooming(false),
  });
}

interface DeselectParams {
  container: HTMLElement;
  cardPosition: { x: number; y: number; width: number; height: number } | null;
  targetCardPosition?: { x: number; y: number; width: number; height: number } | null;
  getCardPositionAtZoom?: (zoom: number) => { x: number; y: number; width: number; height: number } | null;
  getLayoutSizeAtZoom?: (zoom: number) => { width: number; height: number };
  spacer?: HTMLElement | null;
  viewMode: ViewMode;
  zoomLevel: number;
  preSelectionState: SelectionState | null;
  setZoomLevel: (zoom: number) => void;
  setIsZooming: (isZooming: boolean) => void;
  setSelectedItem: (item: null) => void;
  setPreSelectionState: (state: SelectionState | null) => void;
}

/**
 * Deselect card with zoom-out animation if needed
 */
function deselectCard({
  container,
  cardPosition,
  targetCardPosition,
  getCardPositionAtZoom,
  getLayoutSizeAtZoom,
  spacer,
  viewMode,
  zoomLevel,
  preSelectionState,
  setZoomLevel,
  setIsZooming,
  setSelectedItem,
  setPreSelectionState,
}: DeselectParams): void {
  if (!preSelectionState) {
    setSelectedItem(null);
    return;
  }

  // Collection mode: just scroll back
  if (viewMode === 'collection') {
    setSelectedItem(null);
    smoothScrollTo(container, preSelectionState.scrollLeft, preSelectionState.scrollTop, true);
    setPreSelectionState(null);
    return;
  }

  // Grouped mode: check if zoom changed
  const zoomChanged = Math.abs(preSelectionState.zoom - zoomLevel) > 0.001;

  if (!zoomChanged || !cardPosition) {
    setSelectedItem(null);
    smoothScrollTo(container, preSelectionState.scrollLeft, preSelectionState.scrollTop, true);
    setPreSelectionState(null);
    return;
  }

  // Animate zoom out
  setIsZooming(true);

  animateZoomAndScroll({
    container,
    cardPosition,
    targetCardPosition,
    getCardPositionAtZoom,
    getLayoutSizeAtZoom,
    spacer,
    startZoom: zoomLevel,
    targetZoom: preSelectionState.zoom,
    targetScrollLeft: preSelectionState.scrollLeft,
    targetScrollTop: preSelectionState.scrollTop,
    onUpdate: setZoomLevel,
    onComplete: () => {
      setIsZooming(false);
      setSelectedItem(null);
      setPreSelectionState(null);
    },
  });
}

interface ZoomAndCenterParams {
  container: HTMLElement;
  cardPosition: { x: number; y: number; width: number; height: number } | null;
  targetCardPosition?: { x: number; y: number; width: number; height: number } | null;
  getCardPositionAtZoom?: (zoom: number) => { x: number; y: number; width: number; height: number } | null;
  getLayoutSizeAtZoom?: (zoom: number) => { width: number; height: number };
  spacer?: HTMLElement | null;
  itemId: string | number;
  zoomLevel: number;
  totalHeight?: number;
  startScrollPosition?: { x: number; y: number };
  setZoomLevel: (zoom: number) => void;
  setIsZooming: (isZooming: boolean) => void;
}

/**
 * Zoom in and center a card
 */
function zoomAndCenterCard({
  container,
  cardPosition,
  targetCardPosition,
  getCardPositionAtZoom,
  getLayoutSizeAtZoom,
  spacer,
  zoomLevel,
  totalHeight,
  startScrollPosition,
  setZoomLevel,
  setIsZooming,
}: ZoomAndCenterParams): void {
  const targetZoom = Math.min(ZOOM_MAX, Math.max(MIN_ZOOM_ON_SELECT, zoomLevel * ZOOM_MULTIPLIER));
  const shouldZoom = Math.abs(targetZoom - zoomLevel) > 0.001;

  if (!shouldZoom || !cardPosition) {
    if (cardPosition) {
      const { scrollLeft, scrollTop } = calculateCenterScrollPosition(container, cardPosition, zoomLevel, { detailPanelWidth: DETAIL_PANEL_WIDTH, totalHeight });
      smoothScrollTo(container, scrollLeft, scrollTop, true);
    }
    return;
  }

  setIsZooming(true);

  // Use targetCardPosition if available, otherwise fallback to cardPosition
  const { scrollLeft: targetScrollLeft, scrollTop: targetScrollTop } = calculateCenterScrollPosition(
    container,
    targetCardPosition || cardPosition,
    targetZoom,
    { detailPanelWidth: DETAIL_PANEL_WIDTH, totalHeight }
  );

  animateZoomAndScroll({
    container,
    cardPosition,
    targetCardPosition,
    getCardPositionAtZoom,
    getLayoutSizeAtZoom,
    spacer,
    startZoom: zoomLevel,
    targetZoom,
    targetScrollLeft,
    targetScrollTop,
    startScrollLeft: startScrollPosition?.x,
    startScrollTop: startScrollPosition?.y,
    onUpdate: setZoomLevel,
    onComplete: () => {
      setIsZooming(false);
    },
  });
}

/**
 * Get card element by ID from container
 */
export function getCardElementById(_container: HTMLElement, _itemId: string | number): HTMLElement | null {
  // Deprecated: Pixi renderer doesn't use DOM elements for cards
  // Keep parameter names prefixed to indicate intentional non-use.
  void _container;
  void _itemId;
  return null;
}
