// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback } from 'react';
import type React from 'react';
import { animateZoomAndScroll, smoothScrollTo } from '../utils/animations';
import type { Layout } from '../utils/cardPosition';
import type { ViewMode } from '../components/Toolbar';
import { getCardPositionFromLayout, resolveLayoutItemId, type CardPosition } from '../utils/idResolution';
import { createCardPositionCallbacks } from '../utils/cardPosition';
import { BASE_CARD_WIDTH, BASE_CARD_HEIGHT } from '../utils/constants';

type PreSelectionState = { zoom: number; scrollLeft: number; scrollTop: number };

interface UseDetailPanelCloseParams<TItem extends object> {
    selectedItem: TItem | null;
    preSelectionState: { zoom: number; scrollLeft: number; scrollTop: number } | null;
    zoomLevel: number;
    viewMode: ViewMode;
    layout: Layout;
    containerRef: React.RefObject<HTMLDivElement | null>;
    containerDimensions: { width: number; height: number };
    grouping: unknown;
    data: TItem[];
    resolveId: (item: TItem, index: number) => string | number;
    setZoomLevel: (level: number) => void;
    setIsZooming: (zooming: boolean) => void;
    setSelectedItem: (item: TItem | null) => void;
    setPreSelectionState: (state: null) => void;
}

type DetailPanelCloseSetters<TItem extends object> = Pick<
    UseDetailPanelCloseParams<TItem>,
    'setSelectedItem' | 'setPreSelectionState'
>;

interface ZoomBackParams<TItem extends object>
    extends DetailPanelCloseSetters<TItem>,
        Pick<UseDetailPanelCloseParams<TItem>, 'zoomLevel' | 'viewMode' | 'containerDimensions' | 'grouping' | 'setZoomLevel' | 'setIsZooming'> {
    container: HTMLDivElement;
    itemId: string | number;
    cardPosition: CardPosition;
    preSelectionState: PreSelectionState;
}

/** Only grouped mode with a changed zoom and a known card position animates back; everything else scrolls. */
function canZoomBack(
    viewMode: ViewMode,
    preSelectionZoom: number,
    zoomLevel: number,
    cardPosition: CardPosition | null,
): cardPosition is CardPosition {
    const zoomChanged = Math.abs(preSelectionZoom - zoomLevel) > 0.001;
    return viewMode !== 'collection' && zoomChanged && !!cardPosition;
}

function scrollBack<TItem extends object>(
    container: HTMLDivElement,
    preSelectionState: PreSelectionState,
    { setSelectedItem, setPreSelectionState }: DetailPanelCloseSetters<TItem>,
) {
    setSelectedItem(null);
    smoothScrollTo(
        container,
        preSelectionState.scrollLeft,
        preSelectionState.scrollTop,
        true,
    );
    setPreSelectionState(null);
}

function zoomBack<TItem extends object>({
    container,
    itemId,
    cardPosition,
    preSelectionState,
    zoomLevel,
    viewMode,
    containerDimensions,
    grouping,
    setZoomLevel,
    setIsZooming,
    setSelectedItem,
    setPreSelectionState,
}: ZoomBackParams<TItem>) {
    // Calculate target position for animation (zooming out)
    const targetZoom = preSelectionState.zoom;
    const targetContainerWidth = containerDimensions.width / targetZoom;
    const targetContainerHeight = containerDimensions.height;

    const callbacks = createCardPositionCallbacks(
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

    const targetCardPosition = callbacks.getCardPositionAtZoom(targetZoom);

    setIsZooming(true);

    animateZoomAndScroll({
        container,
        cardPosition,
        targetCardPosition,
        getCardPositionAtZoom: callbacks.getCardPositionAtZoom,
        startZoom: zoomLevel,
        targetZoom,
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

export function useDetailPanelClose<TItem extends object>({
    selectedItem,
    preSelectionState,
    zoomLevel,
    viewMode,
    layout,
    containerRef,
    containerDimensions,
    grouping,
    data,
    resolveId,
    setZoomLevel,
    setIsZooming,
    setSelectedItem,
    setPreSelectionState,
}: UseDetailPanelCloseParams<TItem>) {
    return useCallback(() => {
        // Use the containerRef directly as the scrollable viewport
        const container = containerRef.current;
        if (!container || !selectedItem) {
            setSelectedItem(null);
            return;
        }

        // Resolve item ID
        const itemId = resolveLayoutItemId(data, selectedItem, layout, resolveId);

        // Get card position from layout
        const cardPosition = getCardPositionFromLayout(
            itemId,
            layout,
            BASE_CARD_WIDTH,
            BASE_CARD_HEIGHT,
        );

        if (!preSelectionState) {
            setSelectedItem(null);
            return;
        }

        // Collection mode, an unchanged zoom or an unknown card position: just scroll back
        if (!canZoomBack(viewMode, preSelectionState.zoom, zoomLevel, cardPosition)) {
            scrollBack(container, preSelectionState, { setSelectedItem, setPreSelectionState });
            return;
        }

        zoomBack({
            container,
            itemId,
            cardPosition,
            preSelectionState,
            zoomLevel,
            viewMode,
            containerDimensions,
            grouping,
            setZoomLevel,
            setIsZooming,
            setSelectedItem,
            setPreSelectionState,
        });
    }, [
        preSelectionState,
        selectedItem,
        zoomLevel,
        viewMode,
        resolveId,
        setZoomLevel,
        layout,
        grouping,
        containerRef,
        containerDimensions,
        data,
        setSelectedItem,
        setPreSelectionState,
        setIsZooming,
    ]);
}
