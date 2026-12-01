// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../../../Common/for_Primitives/given/a_primitive_dom';
import { defaultMarkdownEditorLabels } from '../../defaultMarkdownEditorLabels';
import { MarkdownFormat } from '../../MarkdownFormat';
import { MarkdownToolbar, type MarkdownToolbarProps } from '../../MarkdownToolbar';

/** Two groups: bold and italic (both with shortcuts), then quote (without one). */
export const twoGroups: MarkdownToolbarProps['formats'] = [
    [MarkdownFormat.Bold, MarkdownFormat.Italic],
    [MarkdownFormat.Quote],
];

/** Mounts a {@link MarkdownToolbar} directly, recording the formats it applies. */
export class a_toolbar_in_the_dom {
    readonly applied: MarkdownFormat[] = [];
    private mounted: MountedPrimitive | undefined;
    private props: MarkdownToolbarProps = {
        formats: twoGroups,
        labels: defaultMarkdownEditorLabels,
        disabled: false,
        onFormat: format => this.applied.push(format),
    };

    async mount(props: Partial<MarkdownToolbarProps> = {}) {
        this.props = { ...this.props, ...props };
        this.mounted = await mountPrimitive(<MarkdownToolbar {...this.props} />);
    }

    async update(props: Partial<MarkdownToolbarProps>) {
        this.props = { ...this.props, ...props };
        await act(async () => this.mounted!.root.render(<MarkdownToolbar {...this.props} />));
    }

    get toolbar() {
        return this.mounted!.container.querySelector<HTMLDivElement>('[data-cratis-part="toolbar"]')!;
    }

    get buttons() {
        return Array.from(this.mounted!.container.querySelectorAll<HTMLButtonElement>('[data-cratis-part="format"]'));
    }

    get tabStops() {
        return this.buttons.map(button => button.tabIndex);
    }

    get focusedIndex() {
        return this.buttons.indexOf(document.activeElement as HTMLButtonElement);
    }

    async press(key: string) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        await act(async () => {
            this.toolbar.dispatchEvent(event);
        });
        return event;
    }

    async focus(index: number) {
        await act(async () => this.buttons[index].focus());
    }

    async unmount() {
        if (this.mounted) await unmountPrimitive(this.mounted);
        this.mounted = undefined;
    }
}
