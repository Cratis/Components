// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, type RefObject } from 'react';
import * as PIXI from 'pixi.js';
import type { CanvasItemData } from './CanvasItemData';

/** The Pixi world and the items {@link usePixiItems} keeps in sync. */
export interface PixiItemsOptions<T extends CanvasItemData> {
    pixiReady: boolean;
    appRef: RefObject<PIXI.Application | null>;
    worldRef: RefObject<PIXI.Container | null>;
    spritesRef: RefObject<Map<string, PIXI.Container>>;
    items: T[];
    renderItem?: (item: T) => PIXI.Container;
    onItemPointerDownRef: RefObject<
        ((item: T, event: PIXI.FederatedPointerEvent) => void) | undefined
    >;
}

type PointerDownRef<T extends CanvasItemData> = PixiItemsOptions<T>['onItemPointerDownRef'];

/** What syncing the items draws into and with, once Pixi is ready. */
interface ItemSync<T extends CanvasItemData> {
    world: PIXI.Container;
    spritesRef: RefObject<Map<string, PIXI.Container>>;
    renderItem: (item: T) => PIXI.Container;
    onItemPointerDownRef: PointerDownRef<T>;
}

const listenForPointerDown = <T extends CanvasItemData>(
    container: PIXI.Container,
    item: T,
    onItemPointerDownRef: PointerDownRef<T>,
) => {
    container.on('pointerdown', (event: PIXI.FederatedPointerEvent) => {
        onItemPointerDownRef.current?.(item, event);
    });
};

const removeDeletedItems = <T extends CanvasItemData>(
    { world, spritesRef }: ItemSync<T>,
    items: T[],
) => {
    const incoming = new Map(items.map((item) => [item.id, item]));

    spritesRef.current.forEach((container, id) => {
        if (!incoming.has(id)) {
            world.removeChild(container);
            container.destroy({ children: true });
            spritesRef.current.delete(id);
        }
    });
};

const moveExistingItem = <T extends CanvasItemData>(
    existing: PIXI.Container,
    item: T,
    onItemPointerDownRef: PointerDownRef<T>,
) => {
    existing.position.set(item.x, item.y);
    // Refresh handler so it always references the latest item object
    existing.removeAllListeners('pointerdown');
    listenForPointerDown(existing, item, onItemPointerDownRef);
};

const addNewItem = <T extends CanvasItemData>(
    { world, spritesRef, renderItem, onItemPointerDownRef }: ItemSync<T>,
    item: T,
) => {
    const container = renderItem(item);
    container.position.set(item.x, item.y);
    container.eventMode = 'static';
    listenForPointerDown(container, item, onItemPointerDownRef);
    world.addChild(container);
    spritesRef.current.set(item.id, container);
};

const addOrMoveItems = <T extends CanvasItemData>(sync: ItemSync<T>, items: T[]) => {
    items.forEach((item) => {
        const existing = sync.spritesRef.current.get(item.id);
        if (existing) {
            moveExistingItem(existing, item, sync.onItemPointerDownRef);
        } else {
            addNewItem(sync, item);
        }
    });
};

/**
 * Adds, moves and removes the Pixi containers for the items, rendering once after each change.
 * @param options The world, sprites and items.
 */
export const usePixiItems = <T extends CanvasItemData>({
    pixiReady,
    appRef,
    worldRef,
    spritesRef,
    items,
    renderItem,
    onItemPointerDownRef,
}: PixiItemsOptions<T>) => {
    // Sync items → PIXI containers
    useEffect(() => {
        const world = worldRef.current;
        if (!pixiReady || !world) return;
        if (!renderItem) return;

        const sync: ItemSync<T> = { world, spritesRef, renderItem, onItemPointerDownRef };

        // Remove deleted items
        removeDeletedItems(sync, items);

        // Add new items; update positions of existing ones
        addOrMoveItems(sync, items);

        // Render directly (not via the empty-world-skipping render()) so removing the last item
        // still clears its pixels from the canvas.
        appRef.current?.renderer.render(appRef.current.stage);
    }, [
        pixiReady,
        items,
        renderItem,
        appRef,
        onItemPointerDownRef,
        spritesRef,
        worldRef,
    ]);
};
