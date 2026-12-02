// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { measureProbe, probeStyle } from '../renderer/fixedProbe';
import { clippingRectOf } from './clippingRect';
import { computeAnchoredPlacement, type AnchoredAlign, type AnchoredRect, type AnchoredPlacement, type AnchoredSide } from './computeAnchoredPlacement';

/** Options for {@link useAnchoredPosition}. */
export interface AnchoredPositionOptions {
    isOpen: boolean;
    side: AnchoredSide;
    align: AnchoredAlign;
    triggerRef: RefObject<HTMLElement | null>;
    panelRef: RefObject<HTMLElement | null>;
    /** The element the panel is portaled into; fixed positions are measured against its containing block. */
    portalContainer: HTMLElement | null;
    /** The gap between the trigger and the panel. Defaults to the placement default. */
    offset?: number;
    /**
     * Subscribes to an extra source of movement while the panel is open, such as a pan and zoom heartbeat.
     * `onChange` re-places at once, without waiting for a frame.
     * @returns The function that unsubscribes.
     */
    subscribe?: (onChange: () => void) => () => void;
    /** Whether the placement is `hidden` while the trigger lies outside the area that clips it. */
    clip?: boolean;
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

const overlaps = (a: AnchoredRect, b: AnchoredRect) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const samePlacement = (a: AnchoredPlacement | null, b: AnchoredPlacement) =>
    a !== null && a.left === b.left && a.top === b.top && a.placement === b.placement && a.hidden === b.hidden;

/**
 * Places an open panel against its trigger and keeps it placed as the panel's content resizes and
 * as the trigger resizes, the window resizes or anything scrolls.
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
    offset,
    subscribe,
    clip = false,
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
            offset,
        });
        const fixed = toFixedCoordinates(portalContainer, computed);
        const next = clip ? { ...fixed, hidden: !overlaps(triggerRect, clippingRectOf(trigger)) } : fixed;
        if (samePlacement(current.current, next)) return;
        current.current = next;
        // Write the position now so a panel that follows a moving trigger does not trail it by a render.
        panel.style.left = `${next.left}px`;
        panel.style.top = `${next.top}px`;
        setPlacement(next);
    }, [side, align, offset, clip, triggerRef, panelRef, portalContainer]);

    useLayoutEffect(() => {
        if (!isOpen) {
            if (current.current !== null) {
                current.current = null;
                setPlacement(null);
            }
            return undefined;
        }
        update();
        // Observers and scroll bursts re-place on the next frame, so a burst costs one measurement.
        let frame = 0;
        const schedule = () => {
            if (frame !== 0) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                update();
            });
        };
        const panel = panelRef.current;
        const trigger = triggerRef.current;
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
        if (panel) observer?.observe(panel);
        if (trigger) observer?.observe(trigger);
        window.addEventListener('resize', schedule);
        window.addEventListener('scroll', schedule, true);
        const unsubscribe = subscribe?.(update);
        return () => {
            unsubscribe?.();
            if (frame !== 0) cancelAnimationFrame(frame);
            observer?.disconnect();
            window.removeEventListener('resize', schedule);
            window.removeEventListener('scroll', schedule, true);
        };
    }, [isOpen, update, subscribe, panelRef, triggerRef, portalContainer]);

    return isOpen ? placement : null;
};
