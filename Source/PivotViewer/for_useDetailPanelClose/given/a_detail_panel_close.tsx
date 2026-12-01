// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi, type Mock } from 'vitest';
import type { ViewMode } from '../../components/Toolbar';
import { useDetailPanelClose } from '../../hooks/useDetailPanelClose';
import { animateZoomAndScroll, smoothScrollTo, type ZoomScrollAnimationParams } from '../../utils/animations';
import { createCardPositionCallbacks, type Layout } from '../../utils/cardPosition';
import { getCardPositionFromLayout, resolveLayoutItemId } from '../../utils/idResolution';

export interface Item {
    name: string;
}

export interface PreSelectionState {
    zoom: number;
    scrollLeft: number;
    scrollTop: number;
}

export interface DetailPanelCloseInputs {
    selectedItem: Item | null;
    preSelectionState: PreSelectionState | null;
    zoomLevel: number;
    viewMode: ViewMode;
    hasContainer: boolean;
}

type HookParams = Parameters<typeof useDetailPanelClose<Item>>[0];

export const resolvedItemId = 'item-7';
export const cardPosition = { x: 10, y: 20, width: 200, height: 176 };
export const targetCardPosition = { x: 5, y: 8, width: 100, height: 88 };

const Probe = ({ params, onClose }: { params: HookParams; onClose: (close: () => void) => void }) => {
    onClose(useDetailPanelClose(params));
    return null;
};

/**
 * Mounts {@link useDetailPanelClose} with recorded setters, a fake container and the animation and
 * layout utilities replaced by spies (the spec mocks their modules).
 */
export class a_detail_panel_close {
    item: Item = { name: 'Selected' };
    data: Item[] = [{ name: 'Other' }, this.item];
    layout = { positions: new Map() } as unknown as Layout;
    grouping = { groups: [] };
    container = document.createElement('div');
    containerRef = { current: this.container as HTMLDivElement | null };
    containerDimensions = { width: 900, height: 600 };
    resolveId = vi.fn((_item: Item, index: number) => index);
    setZoomLevel = vi.fn<(level: number) => void>();
    setIsZooming = vi.fn<(zooming: boolean) => void>();
    setSelectedItem = vi.fn<(item: Item | null) => void>();
    setPreSelectionState = vi.fn<(state: null) => void>();
    getCardPositionAtZoom = vi.fn((_zoom: number) => targetCardPosition);
    close!: () => void;
    private host = document.createElement('div');
    private root: Root = createRoot(this.host);

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        vi.mocked(resolveLayoutItemId).mockReset().mockReturnValue(resolvedItemId);
        vi.mocked(getCardPositionFromLayout).mockReset().mockReturnValue(cardPosition);
        vi.mocked(smoothScrollTo).mockReset();
        vi.mocked(animateZoomAndScroll).mockReset().mockReturnValue(() => undefined);
        vi.mocked(createCardPositionCallbacks).mockReset().mockReturnValue({
            getCardPositionAtZoom: this.getCardPositionAtZoom,
            getLayoutSizeAtZoom: vi.fn(),
        } as unknown as ReturnType<typeof createCardPositionCallbacks>);
    }

    get resolveLayoutItemId() {
        return vi.mocked(resolveLayoutItemId);
    }

    get getCardPositionFromLayout() {
        return vi.mocked(getCardPositionFromLayout);
    }

    get smoothScrollTo() {
        return vi.mocked(smoothScrollTo);
    }

    get animateZoomAndScroll() {
        return vi.mocked(animateZoomAndScroll);
    }

    get createCardPositionCallbacks() {
        return vi.mocked(createCardPositionCallbacks);
    }

    get animation(): ZoomScrollAnimationParams {
        return this.animateZoomAndScroll.mock.calls[0][0];
    }

    params(inputs: DetailPanelCloseInputs): HookParams {
        this.containerRef.current = inputs.hasContainer ? this.container : null;
        return {
            selectedItem: inputs.selectedItem,
            preSelectionState: inputs.preSelectionState,
            zoomLevel: inputs.zoomLevel,
            viewMode: inputs.viewMode,
            layout: this.layout,
            containerRef: this.containerRef,
            containerDimensions: this.containerDimensions,
            grouping: this.grouping,
            data: this.data,
            resolveId: this.resolveId,
            setZoomLevel: this.setZoomLevel,
            setIsZooming: this.setIsZooming,
            setSelectedItem: this.setSelectedItem,
            setPreSelectionState: this.setPreSelectionState,
        };
    }

    render(params: HookParams) {
        act(() => this.root.render(<Probe params={params} onClose={(close) => { this.close = close; }} />));
    }

    closeWith(inputs: DetailPanelCloseInputs) {
        this.render(this.params(inputs));
        this.close();
    }

    /** Every recorded call across the setters and utilities, in invocation order. */
    get callOrder() {
        const recorded: Array<[string, Mock]> = [
            ['setSelectedItem', this.setSelectedItem],
            ['setPreSelectionState', this.setPreSelectionState],
            ['setIsZooming', this.setIsZooming],
            ['smoothScrollTo', this.smoothScrollTo as unknown as Mock],
            ['animateZoomAndScroll', this.animateZoomAndScroll as unknown as Mock],
            ['resolveLayoutItemId', this.resolveLayoutItemId as unknown as Mock],
            ['getCardPositionFromLayout', this.getCardPositionFromLayout as unknown as Mock],
            ['createCardPositionCallbacks', this.createCardPositionCallbacks as unknown as Mock],
            ['getCardPositionAtZoom', this.getCardPositionAtZoom],
        ];
        return recorded
            .flatMap(([name, mock]) => mock.mock.invocationCallOrder.map((order, index) => ({ name, order, args: mock.mock.calls[index] })))
            .sort((left, right) => left.order - right.order)
            .map(({ name, args }) => [name, ...args]);
    }

    clearCalls() {
        [
            this.setSelectedItem,
            this.setPreSelectionState,
            this.setIsZooming,
            this.setZoomLevel,
            this.smoothScrollTo,
            this.animateZoomAndScroll,
            this.resolveLayoutItemId,
            this.getCardPositionFromLayout,
            this.createCardPositionCallbacks,
            this.getCardPositionAtZoom,
        ].forEach((mock) => mock.mockClear());
    }

    unmount() {
        act(() => this.root.unmount());
    }
}
