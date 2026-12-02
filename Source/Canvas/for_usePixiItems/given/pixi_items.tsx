// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { vi } from 'vitest';
import * as PIXI from 'pixi.js';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../../../Common/for_Primitives/given/a_primitive_dom';
import type { CanvasItemData } from '../../CanvasItemData';
import { usePixiItems, type PixiItemsOptions } from '../../usePixiItems';

export interface Item extends CanvasItemData {
    label: string;
}

type Options = PixiItemsOptions<Item>;

const Probe = ({ options }: { options: Options }) => {
    usePixiItems(options);
    return null;
};

/** Hosts usePixiItems over a real Pixi world with a fake renderer, so specs can drive item changes. */
export class pixi_items {
    readonly world = new PIXI.Container();
    readonly stage = new PIXI.Container();
    readonly render = vi.fn<(stage: PIXI.Container) => void>();
    readonly sprites = new Map<string, PIXI.Container>();
    readonly pointerDowns: { item: Item; event: PIXI.FederatedPointerEvent }[] = [];
    readonly renderItem = vi.fn<(item: Item) => PIXI.Container>(() => new PIXI.Container());
    private options: Options = {
        pixiReady: true,
        appRef: { current: { renderer: { render: this.render }, stage: this.stage } as unknown as PIXI.Application },
        worldRef: { current: this.world },
        spritesRef: { current: this.sprites },
        items: [],
        renderItem: this.renderItem,
        onItemPointerDownRef: { current: (item, event) => this.pointerDowns.push({ item, event }) },
    };
    private mounted: MountedPrimitive | undefined;

    async mount(options: Partial<Options>) {
        this.options = { ...this.options, ...options };
        this.mounted = await mountPrimitive(<Probe options={this.options} />);
    }

    async update(options: Partial<Options>) {
        this.options = { ...this.options, ...options };
        await act(async () => this.mounted!.root.render(<Probe options={this.options} />));
    }

    pointerDownOn(id: string) {
        const event = {} as PIXI.FederatedPointerEvent;
        this.sprites.get(id)!.emit('pointerdown', event);
        return event;
    }

    async unmount() {
        if (this.mounted) await unmountPrimitive(this.mounted);
    }
}
