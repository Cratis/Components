// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { expect } from 'chai';
import { within } from 'storybook/test';
import { afterEach, describe, it } from 'vitest';
import { NumberInputCommitReason } from '../NumberInputCommitReason';
import { unmountPrimitive } from '../for_Primitives/given/a_primitive_dom';
import { editNumberInput, mountNumberInput, pressNumberInputKey, type MountedNumberInput } from './given/a_number_input';

describe('when the number region differs from the UI language', () => {
    let mounted: MountedNumberInput | undefined;

    afterEach(async () => {
        if (mounted) await unmountPrimitive(mounted);
    });

    it.each([
        { configuredRegion: 'nb-NO', fieldRegion: undefined },
        { configuredRegion: 'de-DE', fieldRegion: 'nb-NO' },
    ])('should parse and display Bokmål numbers while naming steppers in English ($configuredRegion, $fieldRegion)', async ({ configuredRegion, fieldRegion }) => {
        mounted = await mountNumberInput({
            initialValue: null,
            providerLocale: 'en-US',
            providerFormatLocale: configuredRegion,
            formatLocale: fieldRegion,
            'aria-label': 'Sample amount',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
            insideForm: true,
            name: 'amount',
        });

        const view = within(mounted.container);
        expect(view.getByRole('button', { name: 'Increase Sample amount' })).to.be.instanceOf(HTMLElement);
        expect(view.getByRole('button', { name: 'Decrease Sample amount' })).to.be.instanceOf(HTMLElement);

        await editNumberInput(mounted, '1234,50');
        await pressNumberInputKey(mounted, 'Enter');

        expect(mounted.events).to.deep.equal([
            { kind: 'change', value: 1234.5 },
            { kind: 'commit', value: 1234.5, reason: NumberInputCommitReason.Enter },
        ]);
        expect(mounted.input.value.replace(/[\u00a0\u202f]/gu, ' ')).to.equal('1 234,50');
        expect(new FormData(mounted.form).get('amount')).to.equal('1234.5');
    });

    it('should keep the component identity marker on the root only', async () => {
        mounted = await mountNumberInput({
            initialValue: 12,
            providerLocale: 'en-US',
            formatLocale: 'nb-NO',
            'aria-label': 'Sample amount',
        });

        expect(mounted.container.querySelectorAll('[data-cratis-component="NumberInput"]').length).to.equal(1);
        expect(mounted.input.hasAttribute('data-cratis-component')).to.equal(false);
    });
});
