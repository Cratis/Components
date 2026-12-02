// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { measureProbe, probeStyle } from '../renderer/fixedProbe';
import { computeAnchoredPlacement, type AnchoredAlign, type AnchoredPlacement, type AnchoredSide } from './computeAnchoredPlacement';

/** Options for {@link useAnchoredPosition}. */
export interface AnchoredPositionOptions {
    isOpen: boolean;
    side: AnchoredSide;
    align: AnchoredAlign;
    triggerRef: RefObject<HTMLElement | null>;
    panelRef: RefObject<HTMLElement | null>;
    /** The element the panel is portaled into; fixed positions are measured against its containing block. */
    portalContainer: HTMLElement | null;
}

/** The scrollbar-free viewport; layoutless renderers report zero, so fall back to the window. */
const readViewport = () => ({
    width: document.documentElement.clientWidth || window.innerWidth,
    height: document.documentElement.clientHeight || window.innerHeight,
});

/** Shifts a viewport position into the coordinates of a fixed panel whose containing block is not the viewport. */
const toFixedCoordinates = (container: HTMLElement, placement: AnchoredPlacement): AnchoredPlacement => {
    const probe = document.createElement('div');
    probe.style.cssText = probeStyle;
    container.append(probe);
    const { origin } = measureProbe(probe);
    probe.remove();
    const scale = origin.width > 0 ? origin.width : 1;
    return {
        ...placement,
        left: (placement.left - origin.left) / scale,
        top: (placement.top - origin.top) / scale,
    };
};

const samePlacement = (a: AnchoredPlacement | null, b: AnchoredPlacement) =>
    a !== null && a.left === b.left && a.top === b.top && a.placement === b.placement;

/**
 * Places an open panel against its trigger and keeps it placed as the panel's content resizes and
 * as the window resizes or anything scrolls.
 * @param options - The trigger, panel, side and alignment.
 * @returns The fixed-position placement, or null until the panel has been measured.
 */
export const useAnchoredPosition = ({
    isOpen,
    side,
    align,
    triggerRef,
    panelRef,
    portalContainer,
}: AnchoredPositionOptions): AnchoredPlacement | null => {
    const [placement, setPlacement] = useState<AnchoredPlacement | null>(null);
    const current = useRef<AnchoredPlacement | null>(null);

    const update = useCallback(() => {
        const trigger = triggerRef.current;
        const panel = panelRef.current;
        if (!trigger || !panel || !portalContainer) return;
        const triggerRect = trigger.getBoundingClientRect();
        const panelRect = panel.getBoundingClientRect();
        const computed = computeAnchoredPlacement({
            side,
            align,
            trigger: triggerRect,
            panel: { width: panelRect.width, height: panelRect.height },
            viewport: readViewport(),
        });
        const next = toFixedCoordinates(portalContainer, computed);
        if (samePlacement(current.current, next)) return;
        current.current = next;
        setPlacement(next);
    }, [side, align, triggerRef, panelRef, portalContainer]);

    useLayoutEffect(() => {
        if (!isOpen) {
            if (current.current !== null) {
                current.current = null;
                setPlacement(null);
            }
            return undefined;
        }
        update();
        const panel = panelRef.current;
        const observer = typeof ResizeObserver === 'undefined' || !panel ? null : new ResizeObserver(update);
        if (panel) observer?.observe(panel);
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update, true);
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
        };
    }, [isOpen, update, panelRef, portalContainer]);

    return isOpen ? placement : null;
};
