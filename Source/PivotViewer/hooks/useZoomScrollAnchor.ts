// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useLayoutEffect, useRef } from 'react';

/**
 * Keeps the content the viewport is looking at in view when the scrollable area is resized by a
 * zoom change.
 *
 * Zooming resizes the content underneath a scroll offset that stays where it was, so without this
 * the view lands somewhere unrelated to what the user was looking at. Zooming all the way out is
 * the worst case: the content then fits the viewport, the scroll range collapses to nothing, and
 * zooming back in leaves the offset at zero.
 *
 * In grouped mode that is not merely disorienting - it looks broken. Groups are drawn from the
 * bottom up, so the top of the scrollable area is empty for every group shorter than the tallest
 * one, and an offset of zero shows a blank canvas with no clue that the cards are below. Grouped
 * mode therefore holds its distance from the *bottom*, which is where its content is anchored;
 * every other mode holds the centre.
 *
 * Only a change of zoom level or of the viewport's width moves the scroll offset. The spacer also
 * resizes when the first layout arrives or the data grows, and the offset has to stay where the
 * user left it then. The spacer is still what is measured, after the commit, so the extent has been
 * laid out; if it has not resized yet, the anchoring waits for the resize that follows for the same
 * content, whether that comes with a render or is applied to the element directly.
 *
 * The wheel handler keeps its own cursor-anchored adjustment for the gesture in progress; this
 * covers the zoom paths that have no anchor of their own, such as the toolbar's buttons, slider and
 * reset.
 *
 * @param containerRef The scrolling viewport.
 * @param spacerRef The element whose size defines the scrollable area.
 * @param layout The view mode, the zoom level and the content that is laid out.
 */
export function useZoomScrollAnchor(
    containerRef: React.RefObject<HTMLDivElement | null>,
    spacerRef: React.RefObject<HTMLDivElement | null>,
    { viewMode, zoomLevel, content }: LaidOut,
) {
    const previous = useRef<Measurement | null>(null);

    // Runs after every render: the spacer mounts inside a child, a render or more after this hook
    // first runs, and its size follows from state owned by the caller.
    useLayoutEffect(() => {
        const container = containerRef.current;
        const spacer = spacerRef.current;
        if (!container || !spacer) {
            previous.current = null;
            return;
        }

        const update = () => {
            const last = previous.current;
            const current = measure(container, spacer, { viewMode, zoomLevel, content });
            previous.current = current;
            if (last?.spacer === spacer) reanchor(container, last, current);
        };

        update();
        if (!previous.current?.awaitingResize) return;

        // The spacer can also be resized without a render. Whichever sees the resize first consumes
        // the pending anchor; a size that has not changed leaves it pending.
        const observer = new ResizeObserver(() => {
            if (previous.current?.awaitingResize) update();
        });
        observer.observe(spacer);
        return () => observer.disconnect();
    });
}

interface LaidOut {
    viewMode: string;
    zoomLevel: number;
    /** What is laid out; a resize that comes with new content is not caused by zooming. */
    content: unknown;
}

interface Extent {
    width: number;
    height: number;
}

interface Measurement extends Extent, LaidOut {
    spacer: HTMLDivElement;
    viewportWidth: number;
    awaitingResize: boolean;
}

function measure(container: HTMLDivElement, spacer: HTMLDivElement, laidOut: LaidOut): Measurement {
    return {
        ...laidOut,
        spacer,
        viewportWidth: container.clientWidth,
        width: spacer.offsetWidth,
        height: spacer.offsetHeight,
        awaitingResize: false,
    };
}

function hasSameSize(last: Extent, current: Extent) {
    return last.width === current.width && last.height === current.height;
}

/** Whether a resize between the two measurements comes from zooming or the viewport's width. */
function isReflow(last: Measurement, current: Measurement) {
    if (last.zoomLevel !== current.zoomLevel) return true;
    if (last.content !== current.content || last.viewMode !== current.viewMode) return false;
    return last.awaitingResize || last.viewportWidth !== current.viewportWidth;
}

/** Anchors after a reflow, or marks it as pending while the spacer still has its old size. */
function reanchor(container: HTMLDivElement, last: Measurement, current: Measurement) {
    if (!isReflow(last, current)) return;

    if (hasSameSize(last, current)) {
        current.awaitingResize = true;
        return;
    }

    anchor(container, last, current);
}

function anchor(container: HTMLDivElement, previous: Extent, current: Measurement) {
    const { width, height, viewMode } = current;
    if (previous.height <= 0 || previous.width <= 0) return;

    const maxScrollTop = Math.max(0, height - container.clientHeight);
    const maxScrollLeft = Math.max(0, width - container.clientWidth);

    const horizontalRatio = width / previous.width;
    const anchoredLeft =
        (container.scrollLeft + container.clientWidth / 2) * horizontalRatio
        - container.clientWidth / 2;
    container.scrollLeft = Math.min(maxScrollLeft, Math.max(0, anchoredLeft));

    const verticalRatio = height / previous.height;
    if (viewMode === 'grouped') {
        const previousMaxScrollTop = Math.max(0, previous.height - container.clientHeight);
        const gapFromBottom = Math.max(0, previousMaxScrollTop - container.scrollTop);
        container.scrollTop = Math.min(
            maxScrollTop,
            Math.max(0, maxScrollTop - gapFromBottom * verticalRatio));
    } else {
        const anchoredTop =
            (container.scrollTop + container.clientHeight / 2) * verticalRatio
            - container.clientHeight / 2;
        container.scrollTop = Math.min(maxScrollTop, Math.max(0, anchoredTop));
    }
}
