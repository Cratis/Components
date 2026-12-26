// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, createElement, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { muiUiLibrary } from '../src/index.js';
import { MuiNumberInputSlot } from '../src/numberInput.js';

type SlotId = 'common.textInput' | 'common.textArea' | 'common.numberInput';
const slotIds: readonly SlotId[] = ['common.textInput', 'common.textArea', 'common.numberInput'];

const componentFor = (slotId: SlotId) =>
    // SAFETY: The number input is an atomic slot, and the fixture props below suit all three contracts.
    (slotId === 'common.numberInput'
        ? MuiNumberInputSlot
        : muiUiLibrary.slots[slotId].render) as unknown as ComponentType<Record<string, unknown>>;

const drawOutline = async (slotId: SlotId, props: Record<string, unknown> = {}) => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
        root.render(createElement(componentFor(slotId), props));
    });
    const computed = getComputedStyle(container.querySelector<HTMLElement>('[data-cratis-part="root"]')!);
    const drawn = {
        borderStyle: computed.borderTopStyle,
        borderWidth: computed.borderTopWidth,
        borderColor: computed.borderTopColor,
    };
    await act(async () => root.unmount());
    container.remove();
    return drawn;
};

describe('when drawing the MUI text field outline', () => {
    for (const slotId of slotIds) {
        it(`should give ${slotId} a solid border`, async () => {
            const drawn = await drawOutline(slotId);
            expect(drawn.borderStyle).toBe('solid');
            expect(parseFloat(drawn.borderWidth)).toBeGreaterThan(0);
        });

        for (const state of ['invalid', 'disabled']) {
            it(`should draw the ${state} ${slotId} border in a different colour`, async () => {
                const plain = await drawOutline(slotId);
                const stated = await drawOutline(slotId, { [state]: true });
                expect(stated.borderColor).not.toBe(plain.borderColor);
            });
        }

        it(`should let a consumer style win on ${slotId}`, async () => {
            const drawn = await drawOutline(slotId, { style: { borderTopWidth: '5px' } });
            expect(drawn.borderWidth).toBe('5px');
        });
    }
});
