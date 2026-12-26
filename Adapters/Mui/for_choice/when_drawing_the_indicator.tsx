// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, createElement, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { muiUiLibrary } from '../src/index.js';

type SlotId = 'common.checkbox' | 'common.radio';
const slotIds: readonly SlotId[] = ['common.checkbox', 'common.radio'];

const componentFor = (slotId: SlotId) =>
    // SAFETY: The fixture props below are paired with the corresponding public slot contract.
    muiUiLibrary.slots[slotId].render as unknown as ComponentType<Record<string, unknown>>;

const drawIndicator = async (slotId: SlotId, props: Record<string, unknown>) => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
        root.render(createElement(componentFor(slotId), { onChange: () => undefined, ...props }));
    });
    const indicator = container.querySelector<HTMLElement>('[data-cratis-part="indicator"]')!;
    const computed = getComputedStyle(indicator);
    const drawn = {
        width: computed.width,
        height: computed.height,
        borderStyle: computed.borderTopStyle,
        borderWidth: computed.borderTopWidth,
        // The border follows the text colour, so resolve it when the engine leaves the keyword.
        borderColor: computed.borderTopColor.toLowerCase() === 'currentcolor' ? computed.color : computed.borderTopColor,
        backgroundImage: computed.backgroundImage,
        className: indicator.className,
        opacity: indicator.style.opacity,
    };
    await act(async () => root.unmount());
    container.remove();
    return drawn;
};

describe('when drawing the MUI choice indicator', () => {
    for (const slotId of slotIds) {
        it(`should give the unchecked ${slotId} indicator a size and a solid border`, async () => {
            const drawn = await drawIndicator(slotId, { checked: false });
            expect(parseFloat(drawn.width)).toBeGreaterThan(0);
            expect(parseFloat(drawn.height)).toBeGreaterThan(0);
            expect(drawn.borderStyle).toBe('solid');
            expect(parseFloat(drawn.borderWidth)).toBeGreaterThan(0);
        });

        it(`should draw an invalid ${slotId} indicator in a different colour`, async () => {
            const plain = await drawIndicator(slotId, { checked: false });
            const invalid = await drawIndicator(slotId, { checked: false, invalid: true });
            expect(invalid.borderColor).not.toBe(plain.borderColor);
        });

        it(`should keep the consumer class and style on the ${slotId} indicator`, async () => {
            const drawn = await drawIndicator(slotId, {
                pt: { indicator: { className: 'part-indicator', style: { opacity: 0.5 } } },
            });
            expect(drawn.className.split(' ')).toContain('part-indicator');
            expect(drawn.opacity).toBe('0.5');
        });
    }

    it('should draw a selected common.radio indicator differently from an unselected one', async () => {
        const unselected = await drawIndicator('common.radio', { checked: false });
        const selected = await drawIndicator('common.radio', { checked: true });
        expect(selected.backgroundImage).not.toBe(unselected.backgroundImage);
    });
});
