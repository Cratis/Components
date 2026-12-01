// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { CardSprite } from '../../components/pivot/constants';

/** A card sprite that records where its container was placed. */
export interface RecordingSprite extends CardSprite {
    /** Every position the container was placed at, in order. */
    placements: [number, number][];
}

/**
 * Creates a card sprite.
 * @param fields The fields that differ from a sprite resting at the origin.
 * @returns The sprite.
 */
export const a_sprite = (fields: Partial<CardSprite> = {}): RecordingSprite => {
    const placements: [number, number][] = [];
    // SAFETY: the animation only places the container; the other PIXI parts are never touched.
    const sprite = {
        container: { position: { set: (x: number, y: number) => placements.push([x, y]) } },
        itemId: 1,
        targetX: 0,
        targetY: 0,
        currentX: 0,
        currentY: 0,
        ...fields,
        placements,
    } as unknown as RecordingSprite;
    return sprite;
};

/**
 * Puts sprites in the map the animation reads.
 * @param sprites The sprites.
 * @returns The sprites by item id.
 */
export const sprites_of = (...sprites: CardSprite[]) => new Map<unknown, CardSprite>(sprites.map((sprite, index) => [index, sprite]));
