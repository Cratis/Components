// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { Group, Input, NumberField, type NumberFieldProps } from 'react-aria-components/NumberField';
import { act } from 'react';
import { vi } from 'vitest';
import type { NumberInputCommitReason } from '../../NumberInputCommitReason';
import type { NumberInputProps } from '../../NumberInputProps';
import { renderNumberInputDecrement, renderNumberInputIncrement } from '../../renderNumberInputStep';
import {
    mountPrimitive,
    unmountPrimitive,
    type MountedPrimitive,
} from '../../for_Primitives/given/a_primitive_dom';

/** Mounts both number-input step buttons inside a React Aria number field and exposes them. */
export class a_number_input_step_pair {
    scheduleCommit = vi.fn<(reason: NumberInputCommitReason) => void>();
    fieldChanges = vi.fn<(value: number) => void>();
    private mounted: MountedPrimitive | null = null;

    async render(props: Partial<NumberInputProps> = {}, field: NumberFieldProps = { 'aria-label': 'Quantity' }) {
        const stepProps = props as NumberInputProps;
        this.mounted = await mountPrimitive(
            <NumberField defaultValue={5} onChange={this.fieldChanges} {...field}>
                <Group>
                    <Input />
                    {renderNumberInputDecrement(stepProps, this.scheduleCommit)}
                    {renderNumberInputIncrement(stepProps, this.scheduleCommit)}
                </Group>
            </NumberField>,
        );
    }

    get decrement() {
        return this.mounted!.container.querySelector<HTMLButtonElement>('[data-step="decrement"]')!;
    }

    get increment() {
        return this.mounted!.container.querySelector<HTMLButtonElement>('[data-step="increment"]')!;
    }

    get buttons() {
        return Array.from(this.mounted!.container.querySelectorAll<HTMLButtonElement>('button'));
    }

    async press(button: HTMLButtonElement) {
        await act(async () => button.click());
    }

    async unmount() {
        if (this.mounted) {
            await unmountPrimitive(this.mounted);
            this.mounted = null;
        }
    }
}
