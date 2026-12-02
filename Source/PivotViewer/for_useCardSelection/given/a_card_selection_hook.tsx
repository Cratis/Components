// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import { useCardSelection } from '../../hooks/useCardSelection';
import { handleCardSelection } from '../../utils/selection';
import { createCardPositionCallbacks } from '../../utils/cardPosition';
import type { Layout } from '../../utils/cardPosition';
import type { ViewMode } from '../../components/Toolbar';

export interface Item {
    id: string;
}

export interface CardSelectionInput {
    isPanning?: boolean;
    withoutContainer?: boolean;
    withoutSpacer?: boolean;
    selectedItem?: Item | null;
    zoomLevel?: number;
    viewMode?: ViewMode;
}

type CardClick = ReturnType<typeof useCardSelection<Item>>;
type Params = Parameters<typeof useCardSelection<Item>>[0];

function CardSelectionProbe({ params, onRender }: { params: Params; onRender: (click: CardClick) => void }) {
    onRender(useCardSelection<Item>(params));
    return null;
}

/**
 * Mounts {@link useCardSelection} over three items laid out at array-index keys 0..2, inside a
 * 1200x600 viewport. Selection itself and the zoom-dependent layout math are replaced by spies so the
 * arguments the hook hands over can be observed.
 */
export class a_card_selection_hook {
    data: Item[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    container = document.createElement('div');
    spacer = document.createElement('div');
    layout: Layout = {
        positions: new Map([
            [0, { x: 10, y: 20, groupIndex: 0 }],
            [1, { x: 30, y: 40, groupIndex: 0 }],
            [2, { x: 50, y: 60, groupIndex: 1 }],
        ]),
        totalWidth: 900,
        totalHeight: 700,
    };
    grouping = { name: 'grouping' };
    containerDimensions = { width: 1200, height: 600 };
    scrollPosition = { x: 15, y: 25 };
    preSelectionState = { zoom: 1, scrollLeft: 5, scrollTop: 6 };
    resolveId = vi.fn((_item: Item, _index: number): string | number => 2);
    setZoomLevel = vi.fn();
    setIsZooming = vi.fn();
    setSelectedItem = vi.fn();
    setPreSelectionState = vi.fn();
    targetPosition: { x: number; y: number; width: number; height: number } | null = { x: 70, y: 80, width: 200, height: 176 };
    getCardPositionAtZoom = vi.fn((_zoom: number) => this.targetPosition);
    getLayoutSizeAtZoom = vi.fn((_zoom: number) => ({ width: 1500, height: 2500 }));
    handleCardSelection = vi.mocked(handleCardSelection);
    createCardPositionCallbacks = vi.mocked(createCardPositionCallbacks);
    result!: CardClick;
    private readonly containerRef = { current: null as HTMLDivElement | null };
    private readonly spacerRef = { current: null as HTMLDivElement | null };
    private readonly host = document.createElement('div');
    private readonly root: Root = createRoot(this.host);

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        this.handleCardSelection.mockReset();
        this.createCardPositionCallbacks.mockReset();
        this.createCardPositionCallbacks.mockImplementation(() => ({
            getCardPositionAtZoom: this.getCardPositionAtZoom,
            getLayoutSizeAtZoom: this.getLayoutSizeAtZoom,
        }));
    }

    render(input: CardSelectionInput = {}) {
        this.containerRef.current = input.withoutContainer ? null : this.container;
        this.spacerRef.current = input.withoutSpacer ? null : this.spacer;
        const params: Params = {
            data: this.data,
            isPanning: input.isPanning ?? false,
            selectedItem: input.selectedItem ?? null,
            zoomLevel: input.zoomLevel ?? 1,
            viewMode: input.viewMode ?? 'grouped',
            layout: this.layout,
            containerRef: this.containerRef,
            spacerRef: this.spacerRef,
            containerDimensions: this.containerDimensions,
            scrollPosition: this.scrollPosition,
            preSelectionState: this.preSelectionState,
            grouping: this.grouping,
            resolveId: this.resolveId,
            setZoomLevel: this.setZoomLevel,
            setIsZooming: this.setIsZooming,
            setSelectedItem: this.setSelectedItem,
            setPreSelectionState: this.setPreSelectionState,
        };
        act(() => this.root.render(<CardSelectionProbe params={params} onRender={(click) => { this.result = click; }} />));
    }

    click(item: Item, id?: number | string | null) {
        this.result(item, new MouseEvent('click'), id as number | string | undefined);
    }

    get selection() {
        return this.handleCardSelection.mock.calls[0][0];
    }

    unmount() {
        act(() => this.root.unmount());
    }
}
