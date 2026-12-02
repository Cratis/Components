// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type * as PIXI from 'pixi.js';
import { startAnimationLoop } from '../../components/pivot/animation';
import type { CardSprite } from '../../components/pivot/constants';

/** An animation loop over recording refs, frames and an application. */
export interface AnAnimationLoop {
    /** Everything the loop did, in order. */
    log: string[];

    /** The frame callbacks the loop requested, in order. */
    frames: FrameRequestCallback[];

    /** The refs the loop reads and writes. */
    refs: Parameters<typeof startAnimationLoop>[0] & {
        mountedRef: { current: boolean };
        animationFrameRef: { current: number };
        isAnimatingRef: { current: boolean };
        needsRenderRef: { current: boolean };
        spritesRef: { current: Map<unknown, CardSprite> };
        isViewTransitionRef: { current: boolean };
    };

    /** Starts the loop. */
    start: () => void;
}

/**
 * Creates an animation loop with a mounted application, no sprites and no pending frame.
 * @param withApplication Whether an application is rendering.
 * @returns The loop.
 */
export const an_animation_loop = (withApplication = true): AnAnimationLoop => {
    const log: string[] = [];
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        frames.push(callback);
        log.push(`request ${frames.length}`);
        return 40 + frames.length;
    });
    vi.stubGlobal('cancelAnimationFrame', (handle: number) => log.push(`cancel ${handle}`));
    const stage = {};
    // SAFETY: the loop only renders the stage through the renderer.
    const application = { stage, renderer: { render: (rendered: unknown) => log.push(rendered === stage ? 'render stage' : 'render other') } } as unknown as PIXI.Application;

    const loop: AnAnimationLoop = {
        log,
        frames,
        refs: {
            mountedRef: { current: true },
            appRef: { current: withApplication ? application : null },
            animationFrameRef: { current: 0 },
            isAnimatingRef: { current: false },
            needsRenderRef: { current: false },
            spritesRef: { current: new Map() },
            isViewTransitionRef: { current: false },
            onTransitionComplete: () => log.push('transition complete'),
            syncVisibility: () => log.push('sync visibility'),
        },
        start: () => startAnimationLoop(loop.refs),
    };
    return loop;
};

/**
 * Creates a sprite that eases toward a target far away.
 * @returns The sprite.
 */
export const a_moving_sprite = (): CardSprite =>
    // SAFETY: the animation only places the container; the other PIXI parts are never touched.
    ({ container: { position: { set: () => undefined } }, itemId: 1, targetX: 100, targetY: 0, currentX: 0, currentY: 0 }) as unknown as CardSprite;
