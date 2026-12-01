// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { IconPickerEntry } from '../../IconPickerEntry';
import { IconPickerTrigger, type IconPickerTriggerProps } from '../../IconPickerTrigger';

/** An icon picker trigger mounted into a real document. */
export interface TriggerInTheDom {
    /** The element the trigger is rendered into. */
    container: HTMLDivElement;

    /** The React root rendering it. */
    root: Root;

    /** The trigger element. */
    trigger: () => HTMLButtonElement;

    /**
     * A part inside the trigger.
     * @param part The part name.
     */
    part: (part: string) => HTMLElement | null;
}

/** The entry the trigger shows when one is selected. */
export const selectedEntry: IconPickerEntry = {
    library: 'example-glyphs',
    key: 'map',
    name: 'Map',
    categories: ['Places'],
    renderPreview: () => createElement('svg', { 'data-glyph': 'example-glyphs/map' }),
};

/** The props of a closed, enabled trigger showing nothing. */
export const baseProps: IconPickerTriggerProps = {
    entry: undefined,
    fallbackName: 'Choose an icon',
    missing: false,
    open: false,
    disabled: false,
    readOnly: false,
    invalid: false,
    nameId: 'trigger-name',
    label: 'Icon',
};

/**
 * Renders an {@link IconPickerTrigger}.
 * @param props The props to change from {@link baseProps}.
 * @returns The mounted trigger.
 */
export const renderTrigger = async (props: Partial<IconPickerTriggerProps> = {}): Promise<TriggerInTheDom> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
        root.render(createElement(IconPickerTrigger, { ...baseProps, ...props }));
    });

    return {
        container,
        root,
        trigger: () => container.querySelector<HTMLButtonElement>('[data-cratis-part="trigger"]')!,
        part: (part: string) => container.querySelector<HTMLElement>(`[data-cratis-part="${part}"]`),
    };
};

/**
 * Unmounts a trigger rendered with {@link renderTrigger}.
 * @param rendered The mounted trigger.
 */
export const unmount = async (rendered: TriggerInTheDom) => {
    await act(async () => rendered.root.unmount());
    rendered.container.remove();
};
