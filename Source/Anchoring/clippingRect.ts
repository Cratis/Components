// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { AnchoredRect } from './computeAnchoredPlacement';

const clips = (element: Element) => {
    const { overflowX, overflowY } = getComputedStyle(element);
    return overflowX !== 'visible' || overflowY !== 'visible';
};

/**
 * The area an element can be seen in: the intersection of every scrolling or clipping ancestor's box and the viewport.
 * @param element - The element to look from.
 * @returns A rectangle in viewport coordinates, empty when the clips do not overlap; the viewport when nothing clips the element.
 */
export const clippingRectOf = (element: HTMLElement): AnchoredRect => {
    const visible = {
        left: 0,
        top: 0,
        right: document.documentElement.clientWidth || window.innerWidth,
        bottom: document.documentElement.clientHeight || window.innerHeight,
    };
    for (let ancestor = element.parentElement; ancestor && ancestor !== document.body && ancestor !== document.documentElement; ancestor = ancestor.parentElement) {
        if (!clips(ancestor)) continue;
        const box = ancestor.getBoundingClientRect();
        visible.left = Math.max(visible.left, box.left);
        visible.top = Math.max(visible.top, box.top);
        visible.right = Math.min(visible.right, box.right);
        visible.bottom = Math.min(visible.bottom, box.bottom);
    }
    return visible;
};
