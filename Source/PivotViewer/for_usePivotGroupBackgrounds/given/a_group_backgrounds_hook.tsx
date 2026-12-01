// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import type * as PIXI from 'pixi.js';
import { usePivotGroupBackgrounds } from '../../components/pivot/usePivotGroupBackgrounds';
import type { PivotRenderContext } from '../../components/pivot/PivotRenderContext';
import type { ViewMode } from '../../components/Toolbar';
import type { CardColors } from '../../components/pivot/constants';
import type { GroupingResult, LayoutResult } from '../../engine/types';

export interface GroupBackgroundsInput {
    viewMode?: ViewMode;
    pixiReady?: boolean;
    colorRevision?: number;
    colorOverrides?: object;
    zoomLevel?: number;
}

interface FakeApplication {
    renderer?: { render: ReturnType<typeof vi.fn> };
    stage: object;
}

function GroupBackgroundsProbe({ context }: { context: PivotRenderContext<object> }) {
    usePivotGroupBackgrounds(context);
    return null;
}

/** Mounts {@link usePivotGroupBackgrounds} against fake Pixi containers with a manual frame queue and clock. */
export class a_group_backgrounds_hook {
    groupsContainer: { alpha?: number } | null = { alpha: 1 };
    parentContainer: HTMLDivElement | null = document.createElement('div');
    renderStage = vi.fn();
    app: FakeApplication | null = { renderer: { render: this.renderStage }, stage: {} };
    needsRenderRef = { current: false };
    cardColors = { cardFill: 1 } as unknown as CardColors;
    grouping = { groups: [] } as unknown as GroupingResult;
    layout = { positions: new Map() } as unknown as LayoutResult;
    frames: FrameRequestCallback[] = [];
    cancelledFrames = 0;
    private frameIds: number[] = [];
    private nextFrameId = 1;
    private unmounted = false;
    now = 0;
    private readonly groupsContainerRef = { current: null as PIXI.Container | null };
    private readonly appRef = { current: null as PIXI.Application | null };
    private readonly parentContainerRef = { current: null as HTMLDivElement | null };
    private readonly cardColorsRef = { current: this.cardColors };
    private readonly host = document.createElement('div');
    private readonly root: Root = createRoot(this.host);

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            this.frames.push(callback);
            this.frameIds.push(this.nextFrameId);
            return this.nextFrameId++;
        });
        vi.stubGlobal('cancelAnimationFrame', (id: number) => {
            const index = this.frameIds.indexOf(id);
            if (index < 0) return;
            this.frameIds.splice(index, 1);
            this.frames.splice(index, 1);
            this.cancelledFrames++;
        });
        vi.spyOn(performance, 'now').mockImplementation(() => this.now);
    }

    render(input: GroupBackgroundsInput = {}) {
        this.groupsContainerRef.current = this.groupsContainer as unknown as PIXI.Container;
        this.appRef.current = this.app as unknown as PIXI.Application;
        this.parentContainerRef.current = this.parentContainer;
        const context = {
            props: {
                layout: this.layout,
                grouping: this.grouping,
                zoomLevel: input.zoomLevel ?? 1,
                viewMode: input.viewMode ?? 'grouped',
                colorOverrides: input.colorOverrides,
                containerRef: this.parentContainerRef,
            },
            stage: {
                groupsContainerRef: this.groupsContainerRef,
                appRef: this.appRef,
                needsRenderRef: this.needsRenderRef,
                pixiReady: input.pixiReady ?? true,
            },
            cardColorsRef: this.cardColorsRef,
            colorRevision: input.colorRevision ?? 0,
        } as unknown as PivotRenderContext<object>;
        act(() => this.root.render(<GroupBackgroundsProbe context={context} />));
    }

    runFrame(at: number) {
        this.now = at;
        const callback = this.frames.shift();
        this.frameIds.shift();
        if (!callback) throw new Error('Expected a scheduled animation frame.');
        callback(at);
    }

    get renderCount() {
        return this.renderStage.mock.calls.length;
    }

    unmount() {
        if (this.unmounted) return;
        this.unmounted = true;
        act(() => this.root.unmount());
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    }
}
