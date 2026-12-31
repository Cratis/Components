// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import { usePivotEngine, type UsePivotEngineResult } from '../../hooks/usePivotEngine';
import type { FieldValue } from '../../engine/types';

interface Item {
    name: string;
}

const data: Item[] = [{ name: 'first' }, { name: 'second' }];
const fieldExtractors = new Map<string, (item: Item) => FieldValue>([['name', item => item.name]]);
const indexFields = ['name'];

/** A worker that only does what the specs tell it to. */
export class ControlledWorker {
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onerror: ((error: unknown) => void) | null = null;

    readonly postMessage = vi.fn();
    readonly terminate = vi.fn();
}

export class an_engine_with_a_worker {
    worker!: ControlledWorker;
    engine!: UsePivotEngineResult;
    private readonly root: Root;

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        const created = (worker: ControlledWorker) => { this.worker = worker; };
        vi.stubGlobal('Worker', class extends ControlledWorker {
            constructor() {
                super();
                created(this);
            }
        });
        vi.spyOn(console, 'error').mockReturnValue();
        this.root = createRoot(document.createElement('div'));
        const Engine = () => {
            this.engine = usePivotEngine({ data, fieldExtractors, indexFields });
            return null;
        };
        act(() => this.root.render(<Engine />));
    }

    reportRunning() {
        act(() => this.worker.onmessage?.({ data: { type: 'indexesReady' } }));
    }

    fail() {
        act(() => this.worker.onerror?.(new Error('failed to load')));
    }

    dispose() {
        act(() => this.root.unmount());
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    }
}
