// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback, useEffect, type RefObject } from 'react';
import type { CanvasHandle } from './CanvasHandle';
import type { CanvasItemRegistryEntry } from './CanvasItemRegistryEntry';
import type { MinimapItem } from './CanvasMinimap';
import { useCanvasCameraAnimation } from './useCanvasCameraAnimation';
import { useCanvasZoomControls } from './useCanvasZoomControls';

/** The camera state and operations {@link useCanvasNavigation} drives. */
export interface CanvasNavigationOptions {
    containerRef: RefObject<HTMLDivElement | null>;
    animationFrameRef: RefObject<number | null>;
    panRef: RefObject<{ x: number; y: number }>;
    zoomRef: RefObject<number>;
    itemRegistryRef: RefObject<Map<string, CanvasItemRegistryEntry>>;
    minZoom: number;
    maxZoom: number;
    pixiReady: boolean;
    onHandleReadyRef: RefObject<((handle: CanvasHandle) => void) | undefined>;
    applyWorldTransform: () => void;
    refreshMinimap: () => void;
    render: () => void;
}

/**
 * The zoom controls, minimap panning, animated camera moves, and the imperative handle.
 * @param options The container, camera state and operations.
 * @returns The handlers for the integrated controls and minimap.
 */
export const useCanvasNavigation = ({
    containerRef,
    animationFrameRef,
    panRef,
    zoomRef,
    itemRegistryRef,
    minZoom,
    maxZoom,
    pixiReady,
    onHandleReadyRef,
    applyWorldTransform,
    refreshMinimap,
    render,
}: CanvasNavigationOptions) => {
    const { handleZoomIn, handleZoomOut } = useCanvasZoomControls({
        containerRef, panRef, zoomRef, minZoom, maxZoom, applyWorldTransform, refreshMinimap, render,
    });

    const handleZoomReset = useCallback(() => {
        zoomRef.current = 1;
        applyWorldTransform();
        refreshMinimap();
        render();
    }, [applyWorldTransform, refreshMinimap, render, zoomRef]);

    const handleMinimapPan = useCallback(
        (pan: { x: number; y: number }) => {
            panRef.current = pan;
            applyWorldTransform();
            refreshMinimap();
            render();
        },
        [applyWorldTransform, refreshMinimap, render, panRef],
    );

    const { smoothPanToWorld, smoothPanZoomToWorld } = useCanvasCameraAnimation({
        containerRef, animationFrameRef, panRef, zoomRef, minZoom, maxZoom, applyWorldTransform, refreshMinimap, render,
    });

    const getContainerRect = useCallback((): DOMRect | null => {
        return containerRef.current?.getBoundingClientRect() ?? null;
    }, [containerRef]);

    // Measured, not estimated: the registry holds what each CanvasItem's ResizeObserver last reported, so a
    // fit-to-content computed from it includes everything an item really renders (specifications under the
    // rows included), unlike the size estimates the minimap falls back to before anything has mounted.
    const getItemBounds = useCallback(
        (): MinimapItem[] =>
            Array.from(itemRegistryRef.current.values(), (entry) => ({
                x: entry.x,
                y: entry.y,
                width: entry.width,
                height: entry.height,
            })),
        [itemRegistryRef],
    );

    // Expose imperative handle once the canvas is set up
    useEffect(() => {
        if (!pixiReady) return;
        onHandleReadyRef.current?.({
            smoothPanToWorld,
            smoothPanZoomToWorld,
            getContainerRect,
            getItemBounds,
        });
    }, [
        pixiReady,
        smoothPanToWorld,
        smoothPanZoomToWorld,
        getContainerRect,
        getItemBounds,
        onHandleReadyRef,
    ]);

    return { handleZoomIn, handleZoomOut, handleZoomReset, handleMinimapPan };
};
