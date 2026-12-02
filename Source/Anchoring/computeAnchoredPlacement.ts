// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** Which edge of the trigger the panel opens against. */
export type AnchoredSide = 'right' | 'below' | 'above';

/** Which edge of the trigger the panel lines up with along the other axis. */
export type AnchoredAlign = 'start' | 'center' | 'end';

/** Where the panel ended up relative to the trigger; `above` is a `below` panel that flipped. */
export type AnchoredPlacementSide = 'right' | 'below' | 'above';

/** A rectangle in viewport coordinates. */
export interface AnchoredRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/** A width and height in pixels. */
export interface AnchoredSize {
    width: number;
    height: number;
}

/** What {@link computeAnchoredPlacement} needs to place a panel. */
export interface AnchoredPlacementInput {
    side: AnchoredSide;
    align: AnchoredAlign;
    trigger: AnchoredRect;
    panel: AnchoredSize;
    viewport: AnchoredSize;
    /** The least distance kept between the panel and a viewport edge. Defaults to 8. */
    margin?: number;
    /** The gap between the trigger and the panel. Defaults to 4. */
    offset?: number;
}

/** A fixed-position panel placement in viewport coordinates. */
export interface AnchoredPlacement {
    top: number;
    left: number;
    placement: AnchoredPlacementSide;
    /** Set by position tracking when the anchor lies outside the area that clips it. */
    hidden?: boolean;
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** Clamps a panel's start edge into the viewport; a panel too large for it sticks to the margin. */
const clampStart = (start: number, size: number, available: number, margin: number) =>
    clamp(start, margin, Math.max(margin, available - size - margin));

const alignedStart = (align: AnchoredAlign, startEdge: number, endEdge: number, size: number) => {
    if (align === 'center') return Math.round((startEdge + endEdge - size) / 2);
    return align === 'start' ? startEdge : endEdge - size;
};

/**
 * Computes where a panel opens against a trigger, kept inside the viewport.
 * A `below` panel flips above the trigger when it does not fit below and does fit above; an `above` panel
 * flips below when it does not fit above and does fit below.
 * @param input - The side, alignment, trigger rectangle, panel size and viewport.
 * @returns The panel's top-left corner in viewport coordinates and the side it landed on.
 */
export const computeAnchoredPlacement = ({
    side,
    align,
    trigger,
    panel,
    viewport,
    margin = 8,
    offset = 4,
}: AnchoredPlacementInput): AnchoredPlacement => {
    if (side === 'right') {
        const top = alignedStart(align, trigger.top, trigger.bottom, panel.height);
        return {
            left: clampStart(trigger.right + offset, panel.width, viewport.width, margin),
            top: clampStart(top, panel.height, viewport.height, margin),
            placement: 'right',
        };
    }

    const belowTop = trigger.bottom + offset;
    const fitsBelow = belowTop + panel.height + margin <= viewport.height;
    const aboveTop = trigger.top - offset - panel.height;
    const fitsAbove = aboveTop >= margin;
    const flips = side === 'above' ? !fitsAbove && fitsBelow : !fitsBelow && fitsAbove;
    const placedAbove = side === 'above' ? !flips : flips;
    const left = alignedStart(align, trigger.left, trigger.right, panel.width);
    return {
        left: clampStart(left, panel.width, viewport.width, margin),
        top: clampStart(placedAbove ? aboveTop : belowTop, panel.height, viewport.height, margin),
        placement: placedAbove ? 'above' : 'below',
    };
};
