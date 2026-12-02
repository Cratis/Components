// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { expect } from 'chai';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../../Common/for_Primitives/given/a_primitive_dom';
import type { CanvasHandle } from '../CanvasHandle';
import { useCanvasNavigation } from '../useCanvasNavigation';

describe('when moving the camera', () => {
    let mounted: MountedPrimitive;
    let controls: ReturnType<typeof useCanvasNavigation>;
    let handle: CanvasHandle;
    let now: number;
    let frames: Map<number, FrameRequestCallback>;
    let calls: string[];
    const panRef = { current: { x: 0, y: 0 } };
    const zoomRef = { current: 1 };

    const nextFrame = (time: number) => {
        now = time;
        const [id, callback] = [...frames][0];
        frames.delete(id);
        callback(time);
    };

    beforeEach(async () => {
        now = 0;
        frames = new Map();
        calls = [];
        panRef.current = { x: 0, y: 0 };
        zoomRef.current = 1;
        let nextFrameId = 0;
        vi.spyOn(performance, 'now').mockImplementation(() => now);
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            frames.set(++nextFrameId, callback);
            return nextFrameId;
        });
        vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));

        const viewport = document.createElement('div');
        Object.defineProperties(viewport, { clientWidth: { value: 240 }, clientHeight: { value: 120 } });
        const Probe = () => {
            controls = useCanvasNavigation({
                containerRef: { current: viewport },
                animationFrameRef: { current: null },
                panRef,
                zoomRef,
                itemRegistryRef: { current: new Map() },
                minZoom: 0.5,
                maxZoom: 2,
                pixiReady: true,
                onHandleReadyRef: { current: (ready) => { handle = ready; } },
                applyWorldTransform: () => calls.push('transform'),
                refreshMinimap: () => calls.push('minimap'),
                render: () => calls.push('render'),
            });
            return null;
        };
        mounted = await mountPrimitive(<Probe />);
    });

    afterEach(async () => {
        await unmountPrimitive(mounted);
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it.each([
        { action: 'handleZoomIn', initial: 1.8, bound: 2 },
        { action: 'handleZoomOut', initial: 0.55, bound: 0.5 },
    ] as const)('should keep the viewport center fixed when $action hits its zoom bound', ({ action, initial, bound }) => {
        zoomRef.current = initial;
        controls[action]();
        expect(zoomRef.current).to.equal(bound);
        expect((120 - panRef.current.x) / bound).to.be.closeTo(120 / initial, 0.0001);
        expect((60 - panRef.current.y) / bound).to.be.closeTo(60 / initial, 0.0001);
        expect(calls).to.deep.equal(['transform', 'minimap', 'render']);
    });

    it('should pan to a world point without changing zoom', () => {
        zoomRef.current = 2;
        handle.smoothPanToWorld(20, 10, 100);
        nextFrame(50);
        expect(panRef.current).to.deep.equal({ x: 40, y: 20 });
        nextFrame(100);
        expect(panRef.current).to.deep.equal({ x: 80, y: 40 });
        expect(zoomRef.current).to.equal(2);
        expect(frames.size).to.equal(0);
    });

    it('should replace an active move and center the new point at the clamped zoom', () => {
        handle.smoothPanToWorld(20, 10, 100);
        nextFrame(50);
        handle.smoothPanZoomToWorld(25, 15, 3, 100);
        expect(frames.size).to.equal(1);
        nextFrame(100);
        expect(zoomRef.current).to.equal(1.5);
        nextFrame(150);
        expect(zoomRef.current).to.equal(2);
        expect(panRef.current).to.deep.equal({ x: 70, y: 30 });
        expect(frames.size).to.equal(0);
    });
});
