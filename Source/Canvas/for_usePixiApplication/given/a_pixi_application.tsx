// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import * as PIXI from 'pixi.js';
import { vi } from 'vitest';
import type { CanvasContext } from '../../CanvasContext';
import { usePixiApplication, type PixiApplicationOptions } from '../../usePixiApplication';
import { FakeApplication, fakeSystemTicker } from './fake_pixi';

type Result = ReturnType<typeof usePixiApplication>;

export interface ContainerSize {
    rect: { width: number; height: number };
    client: { width: number; height: number };
}

/** Records what the container's resize observer is given. */
export class FakeResizeObserver {
    static instances: FakeResizeObserver[] = [];
    readonly observed: Element[] = [];
    readonly disconnect = vi.fn();

    constructor(readonly callback: ResizeObserverCallback) {
        FakeResizeObserver.instances.push(this);
    }

    observe(element: Element) {
        this.observed.push(element);
    }

    unobserve() {
        return undefined;
    }

    notify() {
        this.callback([], this as unknown as ResizeObserver);
    }
}

const Probe = ({ options, onResult }: { options: PixiApplicationOptions; onResult: (result: Result) => void }) => {
    onResult(usePixiApplication(options));
    return null;
};

/** Hosts {@link usePixiApplication} over a fake Pixi application, ticker and resize observer. */
export class a_pixi_application {
    container = document.createElement('div');
    containerRef = { current: this.container as HTMLDivElement | null };
    panRef = { current: { x: 12, y: 34 } };
    zoomRef = { current: 1.5 };
    onReady = vi.fn<(context: CanvasContext) => void>();
    onReadyRef = { current: this.onReady as ((context: CanvasContext) => void) | undefined };
    result!: Result;
    private releaseInit: (() => void) | undefined;
    private unmounted = false;
    private root: Root = createRoot(document.createElement('div'));

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        FakeApplication.instances = [];
        FakeApplication.initGate = undefined;
        FakeResizeObserver.instances = [];
        fakeSystemTicker.update.mockClear();
        fakeSystemTicker.stop.mockClear();
        vi.stubGlobal('ResizeObserver', FakeResizeObserver);
        document.body.append(this.container);
        this.size({ rect: { width: 320, height: 240 }, client: { width: 300, height: 200 } });
    }

    size({ rect, client }: ContainerSize) {
        this.container.getBoundingClientRect = () => ({ width: rect.width, height: rect.height }) as DOMRect;
        Object.defineProperty(this.container, 'clientWidth', { configurable: true, value: client.width });
        Object.defineProperty(this.container, 'clientHeight', { configurable: true, value: client.height });
    }

    holdInitialization() {
        FakeApplication.initGate = new Promise<void>((resolve) => {
            this.releaseInit = resolve;
        });
    }

    async completeInitialization() {
        await act(async () => this.releaseInit!());
    }

    async render(captureLayer?: string) {
        const options: PixiApplicationOptions = {
            containerRef: this.containerRef,
            panRef: this.panRef,
            zoomRef: this.zoomRef,
            onReadyRef: this.onReadyRef,
            captureLayer,
        };
        await act(async () => this.root.render(<Probe options={options} onResult={(result) => { this.result = result; }} />));
    }

    get app() {
        return FakeApplication.instances[0];
    }

    get world() {
        return this.app.stage.children[0] as PIXI.Container;
    }

    get observer() {
        return FakeResizeObserver.instances[0];
    }

    get canvas() {
        return this.app.canvas;
    }

    async unmount() {
        if (this.unmounted) return;
        this.unmounted = true;
        await act(async () => this.root.unmount());
        this.container.remove();
        vi.unstubAllGlobals();
    }
}
