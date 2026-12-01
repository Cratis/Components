// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, type ComponentProps } from 'react';
import { Button as ComboBoxButton, ComboBox, Input } from 'react-aria-components/ComboBox';
import { Button as SelectButton, Select, SelectValue } from 'react-aria-components/Select';
import { ComboBoxOptionList, SelectOptionList } from '../../DropdownOptionLists';
import type { ResolvedOption } from '../../resolveOptions';
import {
    mountPrimitive,
    unmountPrimitive,
    type MountedPrimitive,
} from '../../../Common/for_Primitives/given/a_primitive_dom';

export type OptionListKind = 'combo box' | 'select';
export type OptionListProps = ComponentProps<typeof SelectOptionList>;

export const options: ResolvedOption[] = [
    { key: 'one', label: 'One', value: 1, disabled: false },
    { key: 'two', label: 'Two', value: 2, disabled: true },
    { key: 'three', label: 'Three', value: 3, disabled: false },
];

const defaultProps: OptionListProps = {
    pt: undefined,
    panelClassName: undefined,
    zIndex: '1100',
    options,
    isSelected: () => false,
};

/** Mounts an open ComboBox or Select option list inside its React Aria family and exposes its parts. */
export class an_open_option_list {
    private mounted: MountedPrimitive | null = null;

    async render(kind: OptionListKind, props: Partial<OptionListProps> = {}, selectedKey: string | null = null) {
        const listProps = { ...defaultProps, ...props };
        if (kind === 'select') {
            this.mounted = await mountPrimitive(
                <Select aria-label='Choice' defaultOpen defaultSelectedKey={selectedKey}>
                    <SelectButton><SelectValue /></SelectButton>
                    <SelectOptionList {...listProps} />
                </Select>,
            );
            return;
        }
        this.mounted = await mountPrimitive(
            <ComboBox aria-label='Choice' allowsEmptyCollection defaultSelectedKey={selectedKey}>
                <Input />
                <ComboBoxButton>Show</ComboBoxButton>
                <ComboBoxOptionList {...listProps} />
            </ComboBox>,
        );
        const button = this.mounted.container.querySelector('button')!;
        await act(async () => button.click());
    }

    get popover() {
        return document.querySelector<HTMLElement>('[data-cratis-part="popover"]')!;
    }

    get listbox() {
        return document.querySelector<HTMLElement>('[data-cratis-part="listbox"]')!;
    }

    get options() {
        return Array.from(this.listbox.querySelectorAll<HTMLElement>('[role="option"]'));
    }

    async unmount() {
        if (this.mounted) {
            await unmountPrimitive(this.mounted);
            this.mounted = null;
        }
    }
}
