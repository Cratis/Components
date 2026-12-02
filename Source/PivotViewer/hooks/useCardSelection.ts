// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback } from 'react';
import type React from 'react';
import { handleCardSelection } from '../utils/selection';
import type { Layout } from '../utils/cardPosition';
import type { ViewMode } from '../components/Toolbar';
import {
    getCardPositionFromLayout,
    normalizeIdToLayoutKey,
    resolveLayoutItemId,
    type CardPosition,
} from '../utils/idResolution';
import { createCardPositionCallbacks } from '../utils/cardPosition';
import {
    ZOOM_MAX,
    MIN_ZOOM_ON_SELECT,
    ZOOM_MULTIPLIER,
    BASE_CARD_WIDTH,
    BASE_CARD_HEIGHT,
} from '../utils/constants';

interface UseCardSelectionParams<TItem extends object> {
    data: TItem[];
    isPanning: boolean;
    selectedItem: TItem | null;
    zoomLevel: number;
    viewMode: ViewMode;
    layout: Layout;
    containerRef: React.RefObject<HTMLDivElement | null>;
    spacerRef: React.RefObject<HTMLDivElement | null>;
    containerDimensions: { width: number; height: number };
    scrollPosition: { x: number; y: number };
    preSelectionState: { zoom: number; scrollLeft: number; scrollTop: number } | null;
    grouping: unknown;
    getItemId?: (item: TItem, index: number) => string | number;
    resolveId: (item: TItem, index: number) => string | number;
    setZoomLevel: (level: number) => void;
    setIsZooming: (zooming: boolean) => void;
    setSelectedItem: (item: TItem | null) => void;
    setPreSelectionState: (
        state: { zoom: number; scrollLeft: number; scrollTop: number } | null,
    ) => void;
}

interface ClickedCardInput<TItem extends object> {
    data: TItem[];
    item: TItem;
    id: number | string | undefined;
    selectedItem: TItem | null;
    layout: Layout;
    resolveId: (item: TItem, index: number) => string | number;
}

function resolveClickedCard<TItem extends object>({
    data,
    item,
    id,
    selectedItem,
    layout,
    resolveId,
}: ClickedCardInput<TItem>) {
    // Resolve item ID. `id` (when provided by the sprite click) is already the array-index
    // layout key; only fall back to the array-index/resolveId resolution when it's missing,
    // never to a raw consumer id - internal layout ids are array indices, not consumer ids.
    const itemId =
        id !== undefined && id !== null
            ? normalizeIdToLayoutKey(id, layout)
            : resolveLayoutItemId(data, item, layout, resolveId);

    const selectedId = selectedItem
        ? resolveLayoutItemId(data, selectedItem, layout, resolveId)
        : null;

    // Get card position from layout
    const cardPosition = getCardPositionFromLayout(
        itemId,
        layout,
        BASE_CARD_WIDTH,
        BASE_CARD_HEIGHT,
    );

    return { itemId, selectedId, cardPosition };
}

interface SelectionTargetInput {
    itemId: string | number;
    cardPosition: CardPosition | null;
    viewMode: ViewMode;
    zoomLevel: number;
    layout: Layout;
    containerDimensions: { width: number; height: number };
    grouping: unknown;
}

function computeSelectionTarget({
    itemId,
    cardPosition,
    viewMode,
    zoomLevel,
    layout,
    containerDimensions,
    grouping,
}: SelectionTargetInput) {
    let targetCardPosition: CardPosition | null = null;
    // SAFETY: these placeholders are only read when viewMode === 'grouped' && cardPosition,
    // and callbacks is always reassigned to createCardPositionCallbacks' real functions before
    // that branch reads it, so the null placeholder is never actually invoked.
    let callbacks = {
        getCardPositionAtZoom: null as unknown as (
            zoom: number,
        ) => CardPosition | null,
        getLayoutSizeAtZoom: null as unknown as (zoom: number) => {
            width: number;
            height: number;
        },
    };
    let targetTotalHeight = layout.totalHeight;

    if (viewMode === 'grouped' && cardPosition) {
        // Calculate target zoom
        const targetZoom = Math.min(
            ZOOM_MAX,
            Math.max(MIN_ZOOM_ON_SELECT, zoomLevel * ZOOM_MULTIPLIER),
        );

        const targetContainerWidth = containerDimensions.width / targetZoom;
        const targetContainerHeight = containerDimensions.height;

        callbacks = createCardPositionCallbacks(
            itemId,
            // SAFETY: `grouping` is typed `unknown` in this hook's params to avoid a circular
            // type import; it is always the GroupingResult produced by the engine, which is
            // exactly what createCardPositionCallbacks expects.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            grouping as unknown as any,
            viewMode,
            targetContainerWidth,
            targetContainerHeight,
        );

        const targetPosition = callbacks.getCardPositionAtZoom(targetZoom);
        if (targetPosition) {
            targetCardPosition = targetPosition;
        }

        const targetLayout = callbacks.getLayoutSizeAtZoom(targetZoom);
        targetTotalHeight = targetLayout.height;
    }

    return { targetCardPosition, callbacks, targetTotalHeight };
}

export function useCardSelection<TItem extends object>({
    data,
    isPanning,
    selectedItem,
    zoomLevel,
    viewMode,
    layout,
    containerRef,
    spacerRef,
    containerDimensions,
    scrollPosition,
    preSelectionState,
    grouping,
    getItemId,
    resolveId,
    setZoomLevel,
    setIsZooming,
    setSelectedItem,
    setPreSelectionState,
}: UseCardSelectionParams<TItem>) {
    return useCallback(
        (item: TItem, e: MouseEvent, id?: number | string) => {
            if (isPanning) return;

            // Use the containerRef directly as the scrollable viewport
            const container = containerRef.current;
            if (!container) return;

            const { itemId, selectedId, cardPosition } = resolveClickedCard({
                data,
                item,
                id,
                selectedItem,
                layout,
                resolveId,
            });

            // Calculate target position for animation
            const { targetCardPosition, callbacks, targetTotalHeight } = computeSelectionTarget({
                itemId,
                cardPosition,
                viewMode,
                zoomLevel,
                layout,
                containerDimensions,
                grouping,
            });

            handleCardSelection({
                item,
                itemId,
                selectedItemId: selectedId,
                container,
                cardPosition,
                targetCardPosition,
                getCardPositionAtZoom: callbacks.getCardPositionAtZoom,
                getLayoutSizeAtZoom: callbacks.getLayoutSizeAtZoom,
                spacer: spacerRef.current,
                preSelectionState,
                startScrollPosition: { x: scrollPosition.x, y: scrollPosition.y },
                setZoomLevel,
                setIsZooming,
                setSelectedItem,
                setPreSelectionState,
                viewMode,
                zoomLevel,
                totalHeight: targetTotalHeight,
            });
        },
        [
            isPanning,
            selectedItem,
            zoomLevel,
            preSelectionState,
            viewMode,
            resolveId,
            setZoomLevel,
            layout,
            grouping,
            containerRef,
            spacerRef,
            containerDimensions,
            scrollPosition,
            data,
            getItemId,
        ],
    );
}
