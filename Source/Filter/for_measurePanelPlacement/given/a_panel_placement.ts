// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { vi } from 'vitest';
import { measurePanelPlacement, type PanelPosition } from '../../measurePanelPlacement';

/** The edges of a fixed probe's containing block, with the probe's own (scaled) 1px size. */
export interface BlockEdges {
    left: number;
    top: number;
    right: number;
    bottom: number;
    scale?: number;
}

/** The viewport the specs measure in: 1000x800, with the probe's block spanning it. */
export const viewportBlock: BlockEdges = { left: 0, top: 0, right: 1000, bottom: 800 };

/** A 600x600 modal at (100, 50). */
export const modalRect = { left: 100, top: 50, right: 700, bottom: 650 };

/** The panel's max height when it is clamped to the viewport, for an anchor at (300, 300)-(…, 320). */
export const viewportMaxHeight = 456;

/** The panel's max height when it is clamped to the modal, for the same anchor. */
export const modalMaxHeight = 306;

const rect = (left: number, top: number, width: number, height: number) => new DOMRect(left, top, width, height);

const pinned = (inset: string) => parseFloat(inset) === 0;

const probeIn = (edges: BlockEdges): HTMLDivElement => {
    const probe = document.createElement('div');
    const scale = edges.scale ?? 1;
    probe.getBoundingClientRect = () => {
        if (pinned(probe.style.right)) return rect(edges.right - scale, edges.top, scale, scale);
        if (pinned(probe.style.bottom)) return rect(edges.left, edges.bottom - scale, scale, scale);
        return rect(edges.left, edges.top, scale, scale);
    };
    return probe;
};

const styleOf = (overrides: Record<string, string>) => {
    const values: Record<string, string> = {
        transform: 'none',
        translate: 'none',
        scale: 'none',
        rotate: 'none',
        perspective: 'none',
        filter: 'none',
        'backdrop-filter': 'none',
        contain: 'none',
        'container-type': 'normal',
        willChange: 'auto',
        borderLeftWidth: '0px',
        borderTopWidth: '0px',
        borderRightWidth: '0px',
        borderBottomWidth: '0px',
        ...overrides,
    };
    return { ...values, getPropertyValue: (name: string) => values[name] ?? '' } as unknown as CSSStyleDeclaration;
};

/** The probes, modal, panel and anchor that {@link measurePanelPlacement} reads, with stubbed layout. */
export class a_panel_placement {
    readonly portalContainer = document.createElement('div');
    readonly modalRoot = document.createElement('div');
    readonly panel = document.createElement('div');
    readonly anchor = document.createElement('button');

    constructor() {
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800);
        vi.spyOn(document.body, 'clientWidth', 'get').mockReturnValue(1000);
        vi.spyOn(document.body, 'clientHeight', 'get').mockReturnValue(800);
        Object.defineProperty(this.panel, 'offsetWidth', { value: 200 });
        this.anchor.getBoundingClientRect = () => rect(300, 300, 40, 20);
        document.body.append(this.modalRoot);
    }

    measure({
        probe = viewportBlock,
        rootProbe,
        modal = 'containing',
        modalStyle = {},
        modalBounds = modalRect,
    }: {
        probe?: BlockEdges;
        rootProbe?: BlockEdges;
        modal?: 'none' | 'containing' | 'elsewhere';
        modalStyle?: Record<string, string>;
        modalBounds?: { left: number; top: number; right: number; bottom: number };
    }): PanelPosition {
        if (modal === 'containing') this.modalRoot.append(this.portalContainer);
        this.modalRoot.getBoundingClientRect = () =>
            rect(modalBounds.left, modalBounds.top, modalBounds.right - modalBounds.left, modalBounds.bottom - modalBounds.top);
        const original = globalThis.getComputedStyle;
        vi.stubGlobal('getComputedStyle', (element: Element) =>
            element === this.modalRoot ? styleOf(modalStyle) : original(element));
        return measurePanelPlacement({
            probe: probeIn(probe),
            rootProbe: rootProbe ? probeIn(rootProbe) : null,
            modalRoot: modal === 'none' ? null : this.modalRoot,
            portalContainer: this.portalContainer,
            panel: this.panel,
            anchor: this.anchor,
        });
    }

    dispose() {
        this.modalRoot.remove();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    }
}
