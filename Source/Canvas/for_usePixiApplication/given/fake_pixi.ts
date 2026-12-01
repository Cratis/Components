// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { vi } from 'vitest';

/** The stage of a {@link FakeApplication}: records what is added to it. */
export class FakeStage {
    readonly children: unknown[] = [];

    addChild(child: unknown) {
        this.children.push(child);
        return child;
    }
}

/** Stands in for a Pixi application, whose renderer needs a GPU, and holds its initialization until released. */
export class FakeApplication {
    static instances: FakeApplication[] = [];
    static initGate: Promise<void> | undefined;

    readonly stage = new FakeStage();
    readonly canvas = document.createElement('canvas');
    readonly renderer = { render: vi.fn<(stage: unknown) => void>(), resize: vi.fn<(width: number, height: number) => void>() };
    readonly init = vi.fn(async (_options: Record<string, unknown>) => {
        await FakeApplication.initGate;
    });
    readonly destroy = vi.fn<(removeView: boolean, options: Record<string, unknown>) => void>();

    constructor() {
        FakeApplication.instances.push(this);
    }
}

/** Stands in for the Pixi system ticker. */
export const fakeSystemTicker = {
    update: vi.fn<() => void>(),
    stop: vi.fn<() => void>(),
};
