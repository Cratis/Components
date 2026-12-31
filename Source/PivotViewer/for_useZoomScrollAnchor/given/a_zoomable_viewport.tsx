// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, useRef } from 'react';
import { vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { useZoomScrollAnchor } from '../../hooks/useZoomScrollAnchor';

export interface Arrangement {
    zoomLevel: number;
    width: number;
    height: number;
    content: object;
    viewportWidth?: number;
}

function Viewport({ zoomLevel, width, height, content, viewportWidth = 400 }: Arrangement) {
    const containerRef = useRef<HTMLDivElement>(null);
    const spacerRef = useRef<HTMLDivElement>(null);
    useZoomScrollAnchor(containerRef, spacerRef, { viewMode: 'collection', zoomLevel, content });

    return (
        <div ref={containerRef} className="viewport" data-width={viewportWidth}>
            <div ref={spacerRef} style={{ width, height }} />
        </div>
    );
}

interface Observation {
    element: HTMLElement;
    size: string;
    notify: () => void;
}

const sizeOf = (element: HTMLElement) => `${element.style.width} ${element.style.height}`;

/** A 400 by 300 viewport; jsdom does no layout, so the sizes are read from the inline styles. */
export class a_zoomable_viewport {
    private readonly host = document.createElement('div');
    private readonly root: Root;
    private readonly observers = new Set<Observation>();
    private readonly originals = new Map<string, PropertyDescriptor | undefined>();

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        this.define('offsetWidth', element => parseFloat(element.style.width) || 0);
        this.define('offsetHeight', element => parseFloat(element.style.height) || 0);
        this.define('clientWidth', element => Number(element.dataset.width) || 0);
        this.define('clientHeight', () => 300);
        const observers = this.observers;
        vi.stubGlobal('ResizeObserver', class {
            private observation?: Observation;

            constructor(private readonly callback: () => void) { }

            observe(element: HTMLElement) {
                this.observation = { element, size: sizeOf(element), notify: this.callback };
                observers.add(this.observation);
            }

            disconnect() {
                if (this.observation) observers.delete(this.observation);
            }
        });
        document.body.append(this.host);
        this.root = createRoot(this.host);
    }

    get viewport() {
        return this.host.querySelector<HTMLDivElement>('.viewport')!;
    }

    render(arrangement: Arrangement) {
        act(() => this.root.render(<Viewport {...arrangement} />));
        this.notifyResized();
    }

    /** Resizes the spacer directly, as the card selection animation does, without a render. */
    resizeSpacerDirectly(width: number, height: number) {
        const spacer = this.viewport.firstElementChild as HTMLDivElement;
        spacer.style.width = `${width}px`;
        spacer.style.height = `${height}px`;
        this.notifyResized();
    }

    dispose() {
        act(() => this.root.unmount());
        this.host.remove();
        vi.unstubAllGlobals();
        for (const [name, descriptor] of this.originals) {
            if (descriptor) Object.defineProperty(HTMLElement.prototype, name, descriptor);
            else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
        }
    }

    /** As in a browser, observers only hear about elements whose size changed. */
    private notifyResized() {
        for (const observation of [...this.observers]) {
            const size = sizeOf(observation.element);
            if (size === observation.size) continue;
            observation.size = size;
            observation.notify();
        }
    }

    private define(name: string, get: (element: HTMLElement) => number) {
        this.originals.set(name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name));
        Object.defineProperty(HTMLElement.prototype, name, {
            configurable: true,
            get(this: HTMLElement) { return get(this); },
        });
    }
}
