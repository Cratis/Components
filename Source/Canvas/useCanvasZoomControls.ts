// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback } from 'react';
import type { CanvasNavigationOptions } from './useCanvasNavigation';

type ZoomControlOptions = Pick<CanvasNavigationOptions,
    'containerRef' | 'panRef' | 'zoomRef' | 'minZoom' | 'maxZoom' | 'applyWorldTransform' | 'refreshMinimap' | 'render'>;
type CenteredZoomOptions = Omit<ZoomControlOptions, 'minZoom' | 'maxZoom'>;

const ZOOM_FACTOR = 1.2;

function zoomAboutCenter({
    containerRef, panRef, zoomRef, applyWorldTransform, refreshMinimap, render,
}: CenteredZoomOptions, nextZoom: (zoom: number) => number) {
    const container = containerRef.current;
    if (!container) return;

    const cx = container.clientWidth / 2;
    const cy = container.clientHeight / 2;
    const newZoom = nextZoom(zoomRef.current);
    const worldX = (cx - panRef.current.x) / zoomRef.current;
    const worldY = (cy - panRef.current.y) / zoomRef.current;
    panRef.current = { x: cx - worldX * newZoom, y: cy - worldY * newZoom };
    zoomRef.current = newZoom;
    applyWorldTransform();
    refreshMinimap();
    render();
}

export function useCanvasZoomControls({
    containerRef, panRef, zoomRef, minZoom, maxZoom, applyWorldTransform, refreshMinimap, render,
}: ZoomControlOptions) {
    const handleZoomIn = useCallback(() => zoomAboutCenter(
        { containerRef, panRef, zoomRef, applyWorldTransform, refreshMinimap, render },
        (zoom) => Math.min(maxZoom, zoom * ZOOM_FACTOR),
    ), [containerRef, panRef, zoomRef, maxZoom, applyWorldTransform, refreshMinimap, render]);

    const handleZoomOut = useCallback(() => zoomAboutCenter(
        { containerRef, panRef, zoomRef, applyWorldTransform, refreshMinimap, render },
        (zoom) => Math.max(minZoom, zoom / ZOOM_FACTOR),
    ), [containerRef, panRef, zoomRef, minZoom, applyWorldTransform, refreshMinimap, render]);

    return { handleZoomIn, handleZoomOut };
}
