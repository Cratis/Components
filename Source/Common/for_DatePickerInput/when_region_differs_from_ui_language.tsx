// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { expect } from 'chai';
import { act, useState } from 'react';
import { within } from 'storybook/test';
import { afterEach, describe, it } from 'vitest';
import { CratisComponentsProvider } from '../CratisComponentsProvider';
import { DatePickerInput } from '../DatePickerInput';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../for_Primitives/given/a_primitive_dom';

describe('when configuring the date formatting region', () => {
    let mounted: MountedPrimitive | undefined;

    afterEach(async () => {
        if (mounted) await unmountPrimitive(mounted);
    });

    it.each([
        { configuredRegion: undefined, fieldRegion: undefined, expectedPart: 'month' },
        { configuredRegion: 'nb-NO', fieldRegion: undefined, expectedPart: 'day' },
        { configuredRegion: 'en-US', fieldRegion: 'nb-NO', expectedPart: 'day' },
    ])('should render the $expectedPart segment first and keep English calendar chrome ($configuredRegion, $fieldRegion)', async ({ configuredRegion, fieldRegion, expectedPart }) => {
        const ControlledDatePicker = () => {
            const [date, setDate] = useState<Date | null>(new Date(2030, 0, 9));
            return <DatePickerInput aria-label='Sample date' value={date} onChange={setDate} formatLocale={fieldRegion} />;
        };
        mounted = await mountPrimitive(
            <CratisComponentsProvider value={{ locale: 'en-US', formatLocale: configuredRegion }}>
                <ControlledDatePicker />
            </CratisComponentsProvider>,
        );
        const view = within(mounted.container);
        const firstSegment = view.getAllByRole('spinbutton')[0];
        expect(firstSegment).to.equal(view.getByRole('spinbutton', { name: new RegExp(`^${expectedPart}\\b`, 'i') }));

        await act(async () => {
            firstSegment.focus();
            firstSegment.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        });
        expect(firstSegment.getAttribute('aria-valuenow')).to.equal(expectedPart === 'day' ? '10' : '2');

        await act(async () => view.getByRole('button', { name: 'Open calendar Sample date' }).click());
        const calendar = within(within(document.body).getByRole('dialog'));
        expect(calendar.getByRole('button', { name: 'Previous month' })).to.be.instanceOf(HTMLElement);
        expect(calendar.getByRole('button', { name: 'Next month' })).to.be.instanceOf(HTMLElement);
        expect(calendar.getByRole('heading', { name: expectedPart === 'day' ? 'January 2030' : 'February 2030' })).to.be.instanceOf(HTMLElement);
    });
});
