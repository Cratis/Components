// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

/** A dropdown part mounted into a real document. */
export interface PartInTheDom {
    /** The element the part is rendered into. */
    container: HTMLDivElement;

    /** The React root rendering it. */
    root: Root;

    /** The root part. */
    rootPart: () => HTMLElement;

    /** The filter part. */
    filter: () => HTMLElement;
}

/**
 * Renders a dropdown part.
 * @param element The part to render.
 * @returns The mounted part.
 */
export const renderPart = async (element: ReactElement): Promise<PartInTheDom> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
        root.render(element);
    });

    return {
        container,
        root,
        rootPart: () => container.querySelector<HTMLElement>('[data-cratis-part="root"]')!,
        filter: () => container.querySelector<HTMLElement>('[data-cratis-part="filter"]')!,
    };
};

/**
 * Unmounts a part rendered with {@link renderPart}.
 * @param rendered The mounted part.
 */
export const unmount = async (rendered: PartInTheDom) => {
    await act(async () => rendered.root.unmount());
    rendered.container.remove();
};
