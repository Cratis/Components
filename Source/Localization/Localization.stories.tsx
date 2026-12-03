// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { CratisComponentsProvider } from '../Common/CratisComponentsProvider';
import { DatePickerInput } from '../Common/DatePickerInput';
import { TablePaginator } from '../DataTables/TablePaginator';
import { Chip } from '../Display/Chip';
import { LanguageSelector } from './LanguageSelector';

const meta: Meta = {
    title: 'Localization/Message packs',
    parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof meta>;

const Example = () => {
    const [page, setPage] = useState(0);
    const [date, setDate] = useState<Date | null>(null);
    const [showChip, setShowChip] = useState(true);
    return (
        <>
            <DatePickerInput value={date} onChange={setDate} showButtonBar />
            <TablePaginator page={page} pageCount={4} pageLinks totalItems={40} pageSize={10} onPageChange={setPage} />
            {showChip && <Chip label='Oslo' removable onRemove={() => setShowChip(false)} />}
        </>
    );
};

export const English: Story = {
    render: () => <CratisComponentsProvider value={{ locale: 'en-US' }} messagePacks='builtin'><Example /></CratisComponentsProvider>,
};

export const NorwegianBokmal: Story = {
    name: 'Norwegian Bokmål',
    render: () => <CratisComponentsProvider value={{ locale: 'nb-NO' }} messagePacks='builtin'><Example /></CratisComponentsProvider>,
};

const SelectLanguage = () => {
    const [locale, setLocale] = useState('en-US');
    return (
        <CratisComponentsProvider value={{ locale }} messagePacks='builtin'>
            <LanguageSelector value={locale} options={['en-US', 'nb-NO']} onChange={setLocale} />
            <Example />
        </CratisComponentsProvider>
    );
};

export const InteractiveSelector: Story = {
    render: () => <SelectLanguage />,
    parameters: { a11y: { test: 'error' } },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const selector = canvas.getByRole('combobox', { name: 'Select language' });
        await userEvent.selectOptions(selector, 'nb-NO');
        await expect(canvas.getByRole('combobox', { name: 'Velg språk' })).toHaveValue('nb-NO');
        await expect(canvas.getByRole('button', { name: 'Åpne kalenderen Dato' })).toBeVisible();
        await userEvent.selectOptions(selector, 'en-US');
    },
};

const SegmentedLanguage = () => {
    const [locale, setLocale] = useState('en-US');
    return (
        <CratisComponentsProvider value={{ locale }} messagePacks='builtin'>
            <LanguageSelector variant='segmented' value={locale} options={['en-US', 'nb-NO', 'ar']} onChange={setLocale} />
        </CratisComponentsProvider>
    );
};

export const SegmentedSelector: Story = {
    render: () => <SegmentedLanguage />,
    parameters: { a11y: { test: 'error' } },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const group = canvas.getByRole('radiogroup', { name: 'Select language' });
        await userEvent.click(within(group).getByRole('radio', { name: 'norsk bokmål' }));
        await expect(canvas.getByRole('radiogroup', { name: 'Velg språk' })).toBeVisible();
        await expect(canvas.getByRole('radio', { name: 'norsk bokmål' })).toBeChecked();
    },
};
