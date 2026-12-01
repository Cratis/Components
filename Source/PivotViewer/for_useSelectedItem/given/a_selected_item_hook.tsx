// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import { useSelectedItem } from '../../hooks/useSelectedItem';

export interface Item {
    id: string;
}

export interface SelectedItemInput {
    zoomLevel?: number;
    viewMode?: 'collection' | 'grouped';
    withoutContainer?: boolean;
}

type Hook = ReturnType<typeof useSelectedItem<Item>>;

interface ProbeProps {
    containerRef: React.RefObject<HTMLDivElement | null>;
    zoomLevel: number;
    setZoomLevel: (zoom: number) => void;
    viewMode?: 'collection' | 'grouped';
    onRender: (hook: Hook) => void;
}

const resolveId = (item: Item) => item.id;

function SelectedItemProbe({ containerRef, zoomLevel, setZoomLevel, viewMode, onRender }: ProbeProps) {
    onRender(useSelectedItem<Item>(containerRef, zoomLevel, setZoomLevel, resolveId, viewMode));
    return null;
}

const defineValue = (target: object, name: string, value: unknown) =>
    Object.defineProperty(target, name, { configurable: true, writable: true, value });

/**
 * Mounts {@link useSelectedItem} against a 1000x600 viewport over a 3000x2000 scroll area. Cards are
 * 100x50 and positioned relative to the container at a base offset that scales with the zoom the hook
 * last set, so the zoom animations can be followed frame by frame.
 */
export class a_selected_item_hook {
    container = document.createElement('div');
    zoom = 1;
    setZoomLevel = vi.fn((zoom: number) => { this.zoom = zoom; });
    scrollTo = vi.fn();
    frames = new Map<number, FrameRequestCallback>();
    result!: Hook;
    private nextFrame = 1;
    private readonly containerRef = { current: null as HTMLDivElement | null };
    private readonly host = document.createElement('div');
    private readonly root: Root = createRoot(this.host);

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            const id = this.nextFrame++;
            this.frames.set(id, callback);
            return id;
        });
        defineValue(this.container, 'clientWidth', 1000);
        defineValue(this.container, 'clientHeight', 600);
        defineValue(this.container, 'scrollWidth', 3000);
        defineValue(this.container, 'scrollHeight', 2000);
        defineValue(this.container, 'scrollLeft', 0);
        defineValue(this.container, 'scrollTop', 0);
        defineValue(this.container, 'scrollTo', this.scrollTo);
    }

    addCard(id: string, left: number, top: number) {
        const card = document.createElement('div');
        card.className = 'pv-card';
        card.setAttribute('data-card-id', id);
        const container = this.container;
        Object.defineProperties(card, {
            offsetParent: { configurable: true, get: () => container },
            offsetLeft: { configurable: true, get: () => left * this.zoom },
            offsetTop: { configurable: true, get: () => top * this.zoom },
            offsetWidth: { configurable: true, value: 100 },
            offsetHeight: { configurable: true, value: 50 },
        });
        const content = document.createElement('span');
        card.append(content);
        this.container.append(card);
        return content;
    }

    scrollPositionIs(scrollLeft: number, scrollTop: number) {
        this.container.scrollLeft = scrollLeft;
        this.container.scrollTop = scrollTop;
    }

    render(input: SelectedItemInput = {}) {
        this.containerRef.current = input.withoutContainer ? null : this.container;
        act(() => this.root.render(
            <SelectedItemProbe
                containerRef={this.containerRef}
                zoomLevel={input.zoomLevel ?? 1}
                setZoomLevel={this.setZoomLevel}
                viewMode={input.viewMode}
                onRender={(hook) => { this.result = hook; }}
            />,
        ));
    }

    click(item: Item, target: Element) {
        act(() => this.result.handleCardClick(item, { target } as unknown as React.MouseEvent));
    }

    closeDetail() {
        act(() => this.result.closeDetail());
    }

    clearSelection() {
        act(() => this.result.clearSelection());
    }

    runFrame(timestamp: number) {
        const [id, callback] = [...this.frames.entries()][0];
        this.frames.delete(id);
        act(() => callback(timestamp));
    }

    runFrames(...timestamps: number[]) {
        timestamps.forEach((timestamp) => this.runFrame(timestamp));
    }

    get scrollBehavior() {
        return this.container.style.scrollBehavior;
    }

    unmount() {
        act(() => this.root.unmount());
        vi.unstubAllGlobals();
    }
}
