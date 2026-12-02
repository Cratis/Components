// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback } from 'react';
import { easeInOutCubic } from './canvasEasing';
import type { CanvasNavigationOptions } from './useCanvasNavigation';

type CameraAnimationOptions = Pick<CanvasNavigationOptions,
    'containerRef' | 'animationFrameRef' | 'panRef' | 'zoomRef' | 'minZoom' | 'maxZoom' |
    'applyWorldTransform' | 'refreshMinimap' | 'render'>;

type CameraMove = { worldX: number; worldY: number; durationMs: number; targetZoom?: number };
type Camera = Omit<CameraAnimationOptions, 'minZoom' | 'maxZoom'>;

function animateCamera({
    containerRef, animationFrameRef, panRef, zoomRef, applyWorldTransform, refreshMinimap, render,
}: Camera, { worldX, worldY, durationMs, targetZoom }: CameraMove) {
    const container = containerRef.current;
    if (!container) return;

    if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
    }

    const viewportWidth = container.clientWidth;
    const viewportHeight = container.clientHeight;
    const startZoom = zoomRef.current;
    const endZoom = targetZoom ?? startZoom;
    const { x: startPanX, y: startPanY } = panRef.current;
    const endPanX = viewportWidth / 2 - worldX * endZoom;
    const endPanY = viewportHeight / 2 - worldY * endZoom;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
        const progress = Math.min((currentTime - startTime) / durationMs, 1);
        const eased = easeInOutCubic(progress);
        if (targetZoom !== undefined) zoomRef.current = startZoom + (endZoom - startZoom) * eased;
        panRef.current = {
            x: startPanX + (endPanX - startPanX) * eased,
            y: startPanY + (endPanY - startPanY) * eased,
        };
        applyWorldTransform();
        refreshMinimap();
        render();
        animationFrameRef.current = progress < 1 ? requestAnimationFrame(animate) : null;
    };

    animationFrameRef.current = requestAnimationFrame(animate);
}

export function useCanvasCameraAnimation({
    containerRef, animationFrameRef, panRef, zoomRef, minZoom, maxZoom, applyWorldTransform, refreshMinimap, render,
}: CameraAnimationOptions) {
    const smoothPanToWorld = useCallback(
        (worldX: number, worldY: number, durationMs = 600) => animateCamera(
            { containerRef, animationFrameRef, panRef, zoomRef, applyWorldTransform, refreshMinimap, render },
            { worldX, worldY, durationMs },
        ),
        [containerRef, animationFrameRef, panRef, zoomRef, applyWorldTransform, refreshMinimap, render],
    );
    const smoothPanZoomToWorld = useCallback(
        (worldX: number, worldY: number, targetZoom = 1, durationMs = 600) => animateCamera(
            { containerRef, animationFrameRef, panRef, zoomRef, applyWorldTransform, refreshMinimap, render },
            { worldX, worldY, durationMs, targetZoom: Math.min(maxZoom, Math.max(minZoom, targetZoom)) },
        ),
        [containerRef, animationFrameRef, panRef, zoomRef, minZoom, maxZoom, applyWorldTransform, refreshMinimap, render],
    );
    return { smoothPanToWorld, smoothPanZoomToWorld };
}
