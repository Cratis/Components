// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { expect } from 'chai';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { userEvent, within } from 'storybook/test';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { TablePaginator } from '../../DataTables/TablePaginator';
import { Chip } from '../../Display/Chip';
import { LanguageSelector } from '..';

const nothing = () => undefined;

const ControlledSelector = () => {
    const [value, setValue] = useState('en');
    return <LanguageSelector value={value} options={['en', 'nb']} onChange={setValue} label='Language preference' />;
};

describe('when using standalone messages', () => {
    let container: HTMLElement;
    let root: Root;

    beforeEach(() => {
        Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
    });

    it.each([
        { locale: 'nb-NO', messagePacks: undefined, page: 'Next page', remove: 'Remove' },
        { locale: 'nb-NO', messagePacks: 'builtin', page: 'Neste side', remove: 'Fjern' },
        { locale: 'nb', messagePacks: 'builtin', page: 'Neste side', remove: 'Fjern' },
        { locale: 'no', messagePacks: 'builtin', page: 'Neste side', remove: 'Fjern' },
        { locale: 'fr-FR', messagePacks: 'builtin', page: 'Next page', remove: 'Remove' },
    ] as const)('should render the supported messages for $locale and opt-in $messagePacks', async ({ locale, messagePacks, page, remove }) => {
        await act(async () => root.render(
            <CratisComponentsProvider value={{ locale }} messagePacks={messagePacks}>
                <TablePaginator page={0} pageCount={3} onPageChange={nothing} />
                <Chip removable label='Test' />
            </CratisComponentsProvider>,
        ));
        for (const name of [page, remove]) expect(within(container).getByRole('button', { name })).to.be.instanceOf(HTMLElement);
    });

    it('should merge partial overrides by leaf without replacing a formatting callback', async () => {
        await act(async () => root.render(
            <CratisComponentsProvider
                messagePacks='builtin'
                value={{
                    locale: 'nb-NO',
                    locales: { 'nb-NO': { aria: { firstPageLabel: 'Legacy first', lastPageLabel: 'Legacy last' } } },
                    messages: { paginator: { first: 'Configured first', page: (page) => `Custom ${page}` } },
                }}
            >
                <TablePaginator page={0} pageCount={3} pageLinks onPageChange={nothing} ariaLabels={{ first: 'Explicit first' }} />
                <TablePaginator page={0} pageCount={3} pageLinks onPageChange={nothing} />
            </CratisComponentsProvider>,
        ));
        const [explicit, configured] = within(container).getAllByRole('navigation');
        expect(within(explicit).getByRole('button', { name: 'Explicit first' })).to.be.instanceOf(HTMLElement);
        for (const name of ['Configured first', 'Legacy last', 'Neste side', 'Custom 2']) {
            expect(within(configured).getByRole('button', { name })).to.be.instanceOf(HTMLElement);
        }
    });

    it('should accept a controlled value and options without Arc locale state', async () => {
        await act(async () => root.render(<ControlledSelector />));
        const selector = within(container).getByRole<HTMLSelectElement>('combobox', { name: 'Language preference' });
        await act(async () => userEvent.selectOptions(selector, 'nb'));
        expect(selector.value).to.equal('nb');
    });

    it.each([
        { value: 'en-US', options: ['en-GB', 'en-US'], selected: 'en-US' },
        { value: 'nb-NO', options: ['en', 'nb'], selected: 'nb' },
        { value: 'fr-FR', options: ['en', 'nb'], selected: '' },
    ])('should show the supported selection for $value', async ({ value, options, selected }) => {
        await act(async () => root.render(<LanguageSelector value={value} options={options} onChange={nothing} />));
        const selector = within(container).getByRole<HTMLSelectElement>('combobox', { name: 'Select language' });
        expect(selector.value).to.equal(selected);
    });

    it('should distinguish regional options and capitalize endonyms', async () => {
        await act(async () => root.render(
            <LanguageSelector value='en-US' options={['en-US', 'en-GB', 'fr']} onChange={nothing} />,
        ));
        const selector = within(container).getByRole('combobox', { name: 'Select language' });
        for (const name of ['English (United States)', 'English (United Kingdom)', 'Français']) {
            expect(within(selector).getByRole('option', { name })).to.be.instanceOf(HTMLOptionElement);
        }
    });

    it.each([
        { rootAttributes: { id: 'language' }, visibleLabel: <label htmlFor='language'>Display language</label>, name: 'Display language' },
        { rootAttributes: { 'aria-labelledby': 'language-label' }, visibleLabel: <span id='language-label'>UI language</span>, name: 'UI language' },
        { rootAttributes: { 'aria-label': 'Preferred language' }, visibleLabel: null, name: 'Preferred language' },
        { rootAttributes: { id: 'language' }, visibleLabel: null, name: 'Select language' },
    ])('should be accessible as $name', async ({ rootAttributes, visibleLabel, name }) => {
        await act(async () => root.render(
            <>
                <LanguageSelector value='en' options={['en', 'nb']} onChange={nothing} pt={{ root: rootAttributes }} />
                {visibleLabel}
            </>,
        ));
        expect(within(container).getByRole('combobox', { name })).to.be.instanceOf(HTMLSelectElement);
    });
});
