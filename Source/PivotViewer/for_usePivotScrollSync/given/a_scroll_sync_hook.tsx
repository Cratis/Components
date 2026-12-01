// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import { usePivotScrollSync } from '../../components/pivot/usePivotScrollSync';
import type { PivotRenderContext } from '../../components/pivot/PivotRenderContext';

export interface ScrollSyncInput {
    pixiReady?: boolean;
    withoutContainerRef?: boolean;
    withoutContainer?: boolean;
    selectedId?: string | null;
}

interface FakeApplication {
    renderer?: { render: ReturnType<typeof vi.fn> };
    stage: object;
}

function ScrollSyncProbe({ context }: { context: PivotRenderContext<object> }) {
    usePivotScrollSync(context);
    return null;
}

/** Mounts {@link usePivotScrollSync} against a scrollable element, fake Pixi containers and a manual frame queue. */
export class a_scroll_sync_hook {
    container: HTMLDivElement | null = document.createElement('div');
    root: object | null = { name: 'root' };
    groupsContainer = { name: 'groups' };
    sprites = new Map();
    renderStage = vi.fn();
    app: FakeApplication | null = { renderer: { render: this.renderStage }, stage: { name: 'stage' } };
    needsRenderRef = { current: false };
    cardColorsRef = { current: { cardFill: 1 } };
    onCardClickRef = { current: vi.fn() };
    onPanStartRef = { current: vi.fn() };
    isViewTransitionRef = { current: true };
    transitionLayoutRef = { current: { name: 'transition layout' } };
    transitionSeenIdsRef = { current: new Set(['seen']) };
    prevScrollTopRef = { current: 7 };
    prevScrollLeftRef = { current: 3 };
    items = [{ id: 'a' }];
    layout = { name: 'layout' };
    grouping = { name: 'grouping' };
    visibleIds = new Uint32Array([0]);
    cardRenderer = vi.fn();
    resolveId = vi.fn();
    frames = new Map<number, FrameRequestCallback>();
    cancelledFrames: number[] = [];
    private nextFrame = 1;
    private readonly containerRef = { current: null as HTMLDivElement | null };
    private readonly rootRef = { current: null as object | null };
    private readonly appRef = { current: null as FakeApplication | null };
    private readonly groupsContainerRef = { current: this.groupsContainer };
    private readonly spritesRef = { current: this.sprites };
    private readonly host = document.createElement('div');
    private readonly reactRoot: Root = createRoot(this.host);

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            const id = this.nextFrame++;
            this.frames.set(id, callback);
            return id;
        });
        vi.stubGlobal('cancelAnimationFrame', (id: number) => {
            this.cancelledFrames.push(id);
            this.frames.delete(id);
        });
    }

    render(input: ScrollSyncInput = {}) {
        this.containerRef.current = input.withoutContainer ? null : this.container;
        this.rootRef.current = this.root;
        this.appRef.current = this.app;
        const context = {
            props: {
                items: this.items,
                layout: this.layout,
                grouping: this.grouping,
                visibleIds: this.visibleIds,
                cardWidth: 120,
                cardHeight: 80,
                zoomLevel: 1.5,
                panX: 4,
                panY: 6,
                viewportWidth: 800,
                viewportHeight: 600,
                selectedId: input.selectedId ?? null,
                viewMode: 'grouped',
                cardRenderer: this.cardRenderer,
                resolveId: this.resolveId,
                onPanStart: vi.fn(),
                onCardClick: vi.fn(),
                containerRef: input.withoutContainerRef ? undefined : this.containerRef,
            },
            stage: {
                rootRef: this.rootRef,
                groupsContainerRef: this.groupsContainerRef,
                spritesRef: this.spritesRef,
                appRef: this.appRef,
                needsRenderRef: this.needsRenderRef,
                pixiReady: input.pixiReady ?? true,
            },
            transition: {
                isViewTransitionRef: this.isViewTransitionRef,
                transitionLayoutRef: this.transitionLayoutRef,
                transitionSeenIdsRef: this.transitionSeenIdsRef,
                prevScrollTopRef: this.prevScrollTopRef,
                prevScrollLeftRef: this.prevScrollLeftRef,
            },
            cardColorsRef: this.cardColorsRef,
            onCardClickRef: this.onCardClickRef,
            onPanStartRef: this.onPanStartRef,
        } as unknown as PivotRenderContext<object>;
        act(() => this.reactRoot.render(<ScrollSyncProbe context={context} />));
    }

    scrollTo(scrollTop: number, scrollLeft: number) {
        Object.defineProperty(this.container, 'scrollTop', { configurable: true, value: scrollTop });
        Object.defineProperty(this.container, 'scrollLeft', { configurable: true, value: scrollLeft });
        this.scroll();
    }

    scroll() {
        this.container!.dispatchEvent(new Event('scroll'));
    }

    runFrame() {
        const [id, callback] = [...this.frames.entries()][0];
        this.frames.delete(id);
        callback(0);
    }

    unmount() {
        act(() => this.reactRoot.unmount());
    }

    dispose() {
        this.unmount();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    }
}
