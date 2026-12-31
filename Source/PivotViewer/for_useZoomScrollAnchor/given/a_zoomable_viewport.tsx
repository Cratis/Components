// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useZoomScrollAnchor } from '../../hooks/useZoomScrollAnchor';

export interface Arrangement {
    zoomLevel: number;
    width: number;
    height: number;
    content: object;
}

function Viewport({ zoomLevel, width, height, content }: Arrangement) {
    const containerRef = useRef<HTMLDivElement>(null);
    const spacerRef = useRef<HTMLDivElement>(null);
    useZoomScrollAnchor(containerRef, spacerRef, { viewMode: 'collection', zoomLevel, content });

    return (
        <div ref={containerRef} className="viewport">
            <div ref={spacerRef} style={{ width, height }} />
        </div>
    );
}

/** A 400 by 300 viewport; jsdom does no layout, so the sizes are read from the inline styles. */
export class a_zoomable_viewport {
    private readonly host = document.createElement('div');
    private readonly root: Root;
    private readonly originals = new Map<string, PropertyDescriptor | undefined>();

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        this.define('offsetWidth', element => parseFloat(element.style.width) || 0);
        this.define('offsetHeight', element => parseFloat(element.style.height) || 0);
        this.define('clientWidth', () => 400);
        this.define('clientHeight', () => 300);
        document.body.append(this.host);
        this.root = createRoot(this.host);
    }

    get viewport() {
        return this.host.querySelector<HTMLDivElement>('.viewport')!;
    }

    render(arrangement: Arrangement) {
        act(() => this.root.render(<Viewport {...arrangement} />));
    }

    dispose() {
        act(() => this.root.unmount());
        this.host.remove();
        for (const [name, descriptor] of this.originals) {
            if (descriptor) Object.defineProperty(HTMLElement.prototype, name, descriptor);
            else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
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
