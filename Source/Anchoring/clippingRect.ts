// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { AnchoredRect } from './computeAnchoredPlacement';

const clips = (element: Element) => {
    const { overflowX, overflowY } = getComputedStyle(element);
    return overflowX !== 'visible' || overflowY !== 'visible';
};

/**
 * The area an element can be seen in: the nearest scrolling or clipping ancestor's box, limited to the viewport.
 * @param element - The element to look from.
 * @returns A rectangle in viewport coordinates; the viewport when nothing clips the element.
 */
export const clippingRectOf = (element: HTMLElement): AnchoredRect => {
    const viewport = {
        left: 0,
        top: 0,
        right: document.documentElement.clientWidth || window.innerWidth,
        bottom: document.documentElement.clientHeight || window.innerHeight,
    };
    for (let ancestor = element.parentElement; ancestor && ancestor !== document.body && ancestor !== document.documentElement; ancestor = ancestor.parentElement) {
        if (!clips(ancestor)) continue;
        const box = ancestor.getBoundingClientRect();
        return {
            left: Math.max(viewport.left, box.left),
            top: Math.max(viewport.top, box.top),
            right: Math.min(viewport.right, box.right),
            bottom: Math.min(viewport.bottom, box.bottom),
        };
    }
    return viewport;
};
