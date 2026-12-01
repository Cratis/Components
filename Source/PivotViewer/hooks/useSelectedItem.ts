// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useState, useRef, useCallback, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { ZOOM_MAX } from '../utils/utils';

function getOffsetWithin(element: HTMLElement, ancestor: HTMLElement) {
  let current: HTMLElement | null = element;
  let x = 0;
  let y = 0;

  while (current && current !== ancestor) {
    x += current.offsetLeft;
    y += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }

  if (current !== ancestor) {
    const containerRect = ancestor.getBoundingClientRect();
    const elementRect = element.getBoundingClientRect();
    x = elementRect.left - containerRect.left + ancestor.scrollLeft;
    y = elementRect.top - containerRect.top + ancestor.scrollTop;
  }

  return { x, y };
}

function scrollCardToCenter(
  container: HTMLElement,
  card: HTMLElement,
  smooth: boolean = true,
  detailPanelWidth: number = 0
) {
  const { x, y } = getOffsetWithin(card, container);
  const cardCenterX = x + card.offsetWidth / 2;
  const cardCenterY = y + card.offsetHeight / 2;

  const availableWidth = container.clientWidth - detailPanelWidth;
  const targetX = availableWidth / 2;
  const targetY = container.clientHeight / 2;

  const maxScrollLeft = Math.max(0, container.scrollWidth - container.clientWidth);
  const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
  const targetLeft = Math.min(maxScrollLeft, Math.max(0, cardCenterX - targetX));
  const targetTop = Math.min(maxScrollTop, Math.max(0, cardCenterY - targetY));

  container.scrollTo({
    left: targetLeft,
    top: targetTop,
    behavior: smooth ? 'smooth' : 'auto'
  });
}

function escapeAttributeSelectorValue(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

interface Point {
  x: number;
  y: number;
}

interface PreSelectionState {
  zoom: number;
  scrollLeft: number;
  scrollTop: number;
}

interface ZoomAroundCard {
  container: HTMLElement;
  card: HTMLElement;
  startZoom: number;
  targetZoom: number;
  setZoomLevel: (zoom: number) => void;
  endScreenPosition: (cardCenter: Point) => Point;
  onComplete: () => void;
}

interface ZoomBackToPreSelection {
  container: HTMLElement;
  card: HTMLElement;
  zoomLevel: number;
  preSelectionState: PreSelectionState;
  setZoomLevel: (zoom: number) => void;
  setIsZooming: (isZooming: boolean) => void;
  setSelectedItem: (item: null) => void;
  setPreSelectionState: (state: null) => void;
}

const ZOOM_ANIMATION_DURATION = 300;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function getCardCenterWithin(card: HTMLElement, container: HTMLElement): Point {
  const offset = getOffsetWithin(card, container);
  return {
    x: offset.x + card.offsetWidth / 2,
    y: offset.y + card.offsetHeight / 2,
  };
}

function getCardScreenCenter(card: HTMLElement, container: HTMLElement): Point {
  const offset = getOffsetWithin(card, container);
  return {
    x: offset.x + card.offsetWidth / 2 - container.scrollLeft,
    y: offset.y + card.offsetHeight / 2 - container.scrollTop,
  };
}

function scrollWithinBounds(container: HTMLElement, scroll: Point) {
  const maxScrollLeft = container.scrollWidth - container.clientWidth;
  const maxScrollTop = container.scrollHeight - container.clientHeight;
  container.scrollLeft = Math.max(0, Math.min(scroll.x, maxScrollLeft));
  container.scrollTop = Math.max(0, Math.min(scroll.y, maxScrollTop));
}

function animateZoomAroundCard({ container, card, startZoom, targetZoom, setZoomLevel, endScreenPosition, onComplete }: ZoomAroundCard) {
  const start = getCardScreenCenter(card, container);
  let startTime: number | null = null;

  const animate = (timestamp: number) => {
    if (startTime === null) {
      startTime = timestamp;
    }

    const elapsed = timestamp - startTime;
    const progress = Math.min(1, elapsed / ZOOM_ANIMATION_DURATION);
    const easedProgress = easeOutCubic(progress);

    const currentZoom = startZoom + (targetZoom - startZoom) * easedProgress;

    flushSync(() => {
      setZoomLevel(currentZoom);
    });

    const current = getCardCenterWithin(card, container);
    const end = endScreenPosition(current);

    const desiredScreenX = start.x + (end.x - start.x) * easedProgress;
    const desiredScreenY = start.y + (end.y - start.y) * easedProgress;

    scrollWithinBounds(container, { x: current.x - desiredScreenX, y: current.y - desiredScreenY });

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      onComplete();
    }
  };

  requestAnimationFrame(animate);
}

function zoomBackToPreSelection({
  container,
  card,
  zoomLevel,
  preSelectionState,
  setZoomLevel,
  setIsZooming,
  setSelectedItem,
  setPreSelectionState,
}: ZoomBackToPreSelection) {
  setIsZooming(true);
  container.style.scrollBehavior = 'auto';

  const targetScrollLeft = preSelectionState.scrollLeft;
  const targetScrollTop = preSelectionState.scrollTop;

  animateZoomAroundCard({
    container,
    card,
    startZoom: zoomLevel,
    targetZoom: preSelectionState.zoom,
    setZoomLevel,
    endScreenPosition: (cardCenter) => ({ x: cardCenter.x - targetScrollLeft, y: cardCenter.y - targetScrollTop }),
    onComplete: () => {
      container.style.scrollBehavior = '';
      setIsZooming(false);
      setSelectedItem(null);
      setPreSelectionState(null);
      container.scrollLeft = targetScrollLeft;
      container.scrollTop = targetScrollTop;
    },
  });
}

export function useSelectedItem<TItem extends object>(
  containerRef: React.RefObject<HTMLDivElement | null>,
  zoomLevel: number,
  setZoomLevel: (zoom: number) => void,
  resolveId: (item: TItem, index: number) => string | number,
  viewMode: 'collection' | 'grouped' = 'grouped'
) {
  const [selectedItem, setSelectedItem] = useState<TItem | null>(null);
  const [preSelectionState, setPreSelectionState] = useState<PreSelectionState | null>(null);
  const [isZooming, setIsZooming] = useState(false);
  const pendingCenterRaf = useRef<number | null>(null);

  const focusCardById = useCallback((targetId: string | number, detailPanelWidth: number = 380) => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const selector = `[data-card-id="${escapeAttributeSelectorValue(String(targetId))}"]`;
    const latestCard = container.querySelector(selector) as HTMLElement | null;
    if (latestCard) {
      scrollCardToCenter(container, latestCard, true, detailPanelWidth);
    }
  }, [containerRef]);

  const handleCardClick = useCallback((item: TItem, e: React.MouseEvent) => {
    const container = containerRef.current;
    if (!container) return;

    const card = (e.target as HTMLElement).closest('.pv-card') as HTMLElement;
    if (!card) return;

    const itemId = resolveId(item, 0);
    const selectedId = selectedItem ? resolveId(selectedItem, 0) : null;

    if (selectedId === itemId) {
      if (pendingCenterRaf.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(pendingCenterRaf.current);
        pendingCenterRaf.current = null;
      }

      if (viewMode === 'collection') {
        setSelectedItem(null);
        if (preSelectionState) {
          container.scrollTo({ left: preSelectionState.scrollLeft, top: preSelectionState.scrollTop, behavior: 'smooth' });
          setPreSelectionState(null);
        }
        return;
      }

      if (!preSelectionState || Math.abs(preSelectionState.zoom - zoomLevel) <= 0.001) {
        setSelectedItem(null);
        if (preSelectionState) {
          container.scrollTo({ left: preSelectionState.scrollLeft, top: preSelectionState.scrollTop, behavior: 'smooth' });
          setPreSelectionState(null);
        }
        return;
      }

      zoomBackToPreSelection({
        container,
        card,
        zoomLevel,
        preSelectionState,
        setZoomLevel,
        setIsZooming,
        setSelectedItem,
        setPreSelectionState,
      });
      return;
    }

    const isFirstSelection = selectedItem === null;

    if (isFirstSelection) {
      setPreSelectionState({
        zoom: zoomLevel,
        scrollLeft: container.scrollLeft,
        scrollTop: container.scrollTop,
      });
    }

    setSelectedItem(item);

    if (isFirstSelection) {
      if (viewMode === 'collection') {
        focusCardById(itemId, 0);
      } else {
        const zoomMultiplier = 1.15;
        const minZoom = 1.2;
        const targetZoom = Math.min(ZOOM_MAX, Math.max(minZoom, zoomLevel * zoomMultiplier));
        const shouldZoom = Math.abs(targetZoom - zoomLevel) > 0.001;

        if (shouldZoom) {
          const selector = `[data-card-id="${escapeAttributeSelectorValue(String(itemId))}"]`;
          const cardEl = container.querySelector(selector) as HTMLElement | null;

          if (cardEl) {
            setIsZooming(true);
            container.style.scrollBehavior = 'auto';

            const detailPanelWidth = 380;
            const availableWidth = container.clientWidth - detailPanelWidth;
            const targetScreenX = availableWidth / 2;
            const targetScreenY = container.clientHeight / 2;

            animateZoomAroundCard({
              container,
              card: cardEl,
              startZoom: zoomLevel,
              targetZoom,
              setZoomLevel,
              endScreenPosition: () => ({ x: targetScreenX, y: targetScreenY }),
              onComplete: () => {
                container.style.scrollBehavior = '';
                setIsZooming(false);
                requestAnimationFrame(() => {
                  focusCardById(itemId, 380);
                });
              },
            });
          }
        } else {
          focusCardById(itemId, 380);
        }
      }
    } else {
      focusCardById(itemId, viewMode === 'collection' ? 0 : 380);
    }
  }, [selectedItem, zoomLevel, preSelectionState, resolveId, setZoomLevel, containerRef, viewMode]);

  const closeDetail = useCallback(() => {
    const container = containerRef.current;

    if (pendingCenterRaf.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(pendingCenterRaf.current);
      pendingCenterRaf.current = null;
    }

    if (preSelectionState && container && selectedItem) {
      const itemId = resolveId(selectedItem, 0);
      const selector = `[data-card-id="${escapeAttributeSelectorValue(String(itemId))}"]`;
      const cardEl = container.querySelector(selector) as HTMLElement | null;

      if (viewMode === 'collection') {
        setSelectedItem(null);
        container.scrollTo({ left: preSelectionState.scrollLeft, top: preSelectionState.scrollTop, behavior: 'smooth' });
        setPreSelectionState(null);
        return;
      }

      if (cardEl && Math.abs(preSelectionState.zoom - zoomLevel) > 0.001) {
        zoomBackToPreSelection({
          container,
          card: cardEl,
          zoomLevel,
          preSelectionState,
          setZoomLevel,
          setIsZooming,
          setSelectedItem,
          setPreSelectionState,
        });
      } else {
        setSelectedItem(null);
        if (preSelectionState) {
          setZoomLevel(preSelectionState.zoom);
          container.scrollTo({ left: preSelectionState.scrollLeft, top: preSelectionState.scrollTop, behavior: 'smooth' });
          setPreSelectionState(null);
        }
      }
    } else {
      setSelectedItem(null);
      if (preSelectionState) {
        setPreSelectionState(null);
      }
    }
  }, [preSelectionState, selectedItem, zoomLevel, setZoomLevel, containerRef, resolveId, viewMode]);

  const clearSelection = useCallback(() => {
    if (selectedItem) {
      closeDetail();
    }
  }, [selectedItem, closeDetail]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && pendingCenterRaf.current !== null) {
        window.clearTimeout(pendingCenterRaf.current);
        pendingCenterRaf.current = null;
      }
    };
  }, []);

  return {
    selectedItem,
    isZooming,
    handleCardClick,
    closeDetail,
    clearSelection,
  };
}
