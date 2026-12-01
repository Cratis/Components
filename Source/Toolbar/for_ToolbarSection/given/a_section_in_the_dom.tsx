// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ToolbarContext } from '../../ToolbarContext';
import { ToolbarSection, type ToolbarSectionProps } from '../../ToolbarSection';

/** The size every element reports for its natural dimensions while a section is mounted. */
export const measured = { width: 120, height: 40 };

/** A toolbar section with a draw and a text context, mounted into a real document. */
export interface SectionInTheDom {
    /** The element the section is rendered into. */
    container: HTMLDivElement;

    /** The React root rendering it. */
    root: Root;

    /** The section element. */
    section: () => HTMLElement;

    /**
     * The context element with a name.
     * @param name The context name.
     */
    context: (name: string) => HTMLElement;

    /**
     * Renders the section again with other props.
     * @param props The props to render with.
     */
    rerender: (props: Omit<ToolbarSectionProps, 'children'>) => Promise<void>;
}

const originalWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!;
const originalHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;

const sectionWith = (props: Omit<ToolbarSectionProps, 'children'>) => (
    <ToolbarSection {...props}>
        <ToolbarContext name='draw'>
            <button type='button'>Pen</button>
        </ToolbarContext>
        <ToolbarContext name='text'>
            <button type='button'>Font</button>
        </ToolbarContext>
    </ToolbarSection>
);

/**
 * Renders a {@link ToolbarSection} with a draw and a text context.
 * @param props The section's props, without its children.
 * @returns The mounted section.
 */
export const renderSection = async (props: Omit<ToolbarSectionProps, 'children'> = {}): Promise<SectionInTheDom> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => measured.width });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => measured.height });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
        root.render(sectionWith(props));
    });

    return {
        container,
        root,
        section: () => container.querySelector<HTMLElement>('[data-cratis-part="toolbar-section"]')!,
        context: (name: string) => container.querySelector<HTMLElement>(`[data-context-name="${name}"]`)!,
        rerender: async (next: Omit<ToolbarSectionProps, 'children'>) => {
            await act(async () => {
                root.render(sectionWith(next));
            });
        },
    };
};

/**
 * Unmounts a section rendered with {@link renderSection} and restores element measurements.
 * @param rendered The mounted section.
 */
export const unmount = async (rendered: SectionInTheDom) => {
    await act(async () => rendered.root.unmount());
    rendered.container.remove();
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', originalWidth);
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalHeight);
    measured.width = 120;
    measured.height = 40;
};
