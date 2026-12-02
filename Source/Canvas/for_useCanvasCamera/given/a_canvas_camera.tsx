// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { vi } from 'vitest';
import type * as PIXI from 'pixi.js';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../../../Common/for_Primitives/given/a_primitive_dom';
import type { CanvasMinimapHandle } from '../../CanvasMinimap';
import { canvasGesture } from '../../canvasGesture';
import { canvasTransformActivity } from '../../canvasTransformActivity';
import { useCanvasCamera, type CanvasCameraOptions } from '../../useCanvasCamera';

/** Which surfaces the camera is mounted without; every surface is present unless listed here. */
export type MissingSurface = 'app' | 'world' | 'minimap' | 'overlay' | 'zoomLayer';

/**
 * Mounts {@link useCanvasCamera} over recorded Pixi world, app and minimap stand-ins, real overlay and
 * zoom layer elements and a manual animation frame queue, recording every write in call order.
 */
export class a_canvas_camera {
    readonly calls: string[] = [];
    readonly frames = new Map<number, FrameRequestCallback>();
    readonly worldPositions: number[][] = [];
    readonly worldScales: number[] = [];
    readonly transformChanges: { zoom: number; pan: { x: number; y: number } }[] = [];
    readonly minimapUpdates: unknown[][] = [];
    readonly overlay = document.createElement('div');
    readonly zoomLayer = document.createElement('div');
    readonly panRef = { current: { x: 10, y: 20 } };
    readonly zoomRef = { current: 2 };
    camera!: ReturnType<typeof useCanvasCamera>;
    private nextFrameId = 0;
    private mounted: MountedPrimitive | undefined;
    private readonly unsubscribes: (() => void)[] = [];

    constructor(private readonly missing: MissingSurface[] = []) {}

    async mount(minZoom = 0.5, maxZoom = 4) {
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            this.frames.set(++this.nextFrameId, callback);
            return this.nextFrameId;
        });
        this.unsubscribes.push(canvasTransformActivity.subscribe(() => this.calls.push('transformActivity')));
        this.unsubscribes.push(canvasGesture.subscribe(active => this.calls.push(`gesture:${active}`)));

        const world = {
            position: { set: (x: number, y: number) => { this.calls.push('world.position'); this.worldPositions.push([x, y]); } },
            scale: { set: (scale: number) => { this.calls.push('world.scale'); this.worldScales.push(scale); } },
        } as unknown as PIXI.Container;
        const app = { renderer: { width: 800, height: 600 } } as unknown as PIXI.Application;
        const minimap = {
            update: (...args: unknown[]) => { this.calls.push('minimap'); this.minimapUpdates.push(args); },
        } as unknown as CanvasMinimapHandle;
        const present = <T,>(surface: MissingSurface, value: T) => (this.missing.includes(surface) ? null : value);

        const options: CanvasCameraOptions = {
            appRef: { current: present('app', app) },
            worldRef: { current: present('world', world) },
            minimapRef: { current: present('minimap', minimap) },
            overlayRef: { current: present('overlay', this.overlay) },
            zoomLayerRef: { current: present('zoomLayer', this.zoomLayer) },
            panRef: this.panRef,
            zoomRef: this.zoomRef,
            onTransformChangeRef: {
                current: (zoom, pan) => {
                    this.calls.push('transformChange');
                    this.transformChanges.push({ zoom, pan });
                },
            },
            render: () => { this.calls.push('render'); },
            minZoom,
            maxZoom,
        };
        const Probe = () => {
            this.camera = useCanvasCamera(options);
            return null;
        };
        this.mounted = await mountPrimitive(<Probe />);
    }

    runFrames() {
        const pending = [...this.frames.values()];
        this.frames.clear();
        pending.forEach(callback => callback(0));
    }

    async unmount() {
        if (this.mounted) await unmountPrimitive(this.mounted);
        this.mounted = undefined;
    }

    async dispose() {
        await this.unmount();
        this.unsubscribes.forEach(unsubscribe => unsubscribe());
        canvasGesture.set(false);
        vi.unstubAllGlobals();
    }
}
