// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createLocale, type LocaleStore } from '@cratis/arc/localization';
import { Arc, ArcContext } from '@cratis/arc.react';
import { DialogButtons } from '@cratis/arc.react/dialogs';
import { expect } from 'chai';
import { act, type ContextType } from 'react';
import { userEvent, within } from 'storybook/test';
import { afterEach, describe, expectTypeOf, it } from 'vitest';
import { DatePickerInput } from '../../Common/DatePickerInput';
import { TablePaginator } from '../../DataTables/TablePaginator';
import { Dialog } from '../../Dialogs/Dialog';
import { CheckboxListFilter } from '../../Filter/CheckboxListFilter';
import { useFormatting } from '../../Formatting/useFormatting';
import { render, unmount, type DialogInTheDom } from '../../Dialogs/for_Dialog/given/a_dialog_in_the_dom';
import { ArcComponentsProvider, LanguageSelector, type ArcComponentsProviderProps } from '..';
import type { useArcLocale } from '../useArcLocale';

type ExpectedArcLocale = {
    readonly locale: string;
    readonly formatLocale: string;
    readonly supported: readonly string[];
    readonly setLocale: (tag: string) => void;
};

expectTypeOf<ContextType<typeof ArcContext>['locale']>().toEqualTypeOf<ExpectedArcLocale | undefined>();
expectTypeOf<ReturnType<typeof useArcLocale>>().toEqualTypeOf<ExpectedArcLocale | undefined>();

const english = ['Select language', 'Cancel', 'Next page', 'Open calendar Date', 'Search…'];
const bokmal = ['Velg språk', 'Avbryt', 'Neste side', 'Åpne kalenderen Dato', 'Søk …'];
const formatSample = 1234.5;
const nothing = () => undefined;

const Amount = () => <output aria-label='Example amount'>{useFormatting().formatNumber(formatSample)}</output>;

const Controls = () => (
    <Dialog title='Preferences' buttons={DialogButtons.OkCancel}>
        <LanguageSelector />
        <TablePaginator page={0} pageCount={3} onPageChange={nothing} />
        <DatePickerInput value={null} onChange={nothing} />
        <CheckboxListFilter options={[{ key: 'one', label: 'Test', value: 'one' }]} selected={new Set()} searchable onToggle={nothing} />
        <Amount />
    </Dialog>
);

const ArcExample = ({ locale, value }: { locale: LocaleStore; value?: ArcComponentsProviderProps['value'] }) => (
    <Arc locale={locale}>
        <ArcComponentsProvider value={value}><Controls /></ArcComponentsProvider>
    </Arc>
);

const createExampleLocale = () => createLocale({ defaultLocale: 'en-US', supported: ['en-US', 'nb-NO'] });

const preferences = () => within(within(document.body).getByRole('dialog', { name: 'Preferences' }));

const checkFormatting = (locale: string) => {
    expect(preferences().getByRole('status', { name: 'Example amount' }).textContent)
        .to.equal(new Intl.NumberFormat(locale).format(formatSample));
};

const checkLabels = ([language, cancel, nextPage, openCalendar, search]: string[]) => {
    const dialog = preferences();
    expect(dialog.getByRole('combobox', { name: language })).to.be.instanceOf(HTMLElement);
    for (const name of [cancel, nextPage, openCalendar]) expect(dialog.getByRole('button', { name })).to.be.instanceOf(HTMLElement);
    expect(dialog.getByRole('searchbox', { name: search })).to.be.instanceOf(HTMLElement);
};

describe('when following the Arc locale', () => {
    let rendered: DialogInTheDom | undefined;
    afterEach(async () => {
        if (rendered) await unmount(rendered);
        rendered = undefined;
    });

    it('should switch labels and formatting in both directions through Arc’s selector', async () => {
        const locale = createExampleLocale();
        rendered = await render(<ArcExample locale={locale} />, 'button:Ok');
        checkLabels(english);
        checkFormatting('en-US');
        const selector = preferences().getByRole('combobox', { name: english[0] });
        expect(within(selector).getByRole('option', { name: 'English' }).getAttribute('lang')).to.equal('en-US');
        expect(within(selector).getByRole('option', { name: 'norsk bokmål' }).getAttribute('lang')).to.equal('nb-NO');
        expect(within(selector).getAllByRole('option')).to.have.length(2);

        await act(async () => userEvent.selectOptions(selector, 'nb-NO'));
        expect(locale.getSnapshot().locale).to.equal('nb-NO');
        checkLabels(bokmal);
        checkFormatting('nb-NO');
        await act(async () => userEvent.selectOptions(preferences().getByRole('combobox', { name: bokmal[0] }), 'en-US'));
        expect(locale.getSnapshot().locale).to.equal('en-US');
        checkLabels(english);
        checkFormatting('en-US');
    });

    it('should let Components override the UI language and formatting region independently', async () => {
        rendered = await render(<ArcExample locale={createExampleLocale()} value={{ locale: 'nb', formatLocale: 'de-DE' }} />, 'button:OK');
        checkLabels(bokmal);
        checkFormatting('de-DE');
    });

    it('should use the configured defaults and omit an uncontrolled selector with old Arc', async () => {
        rendered = await render(
            <ArcContext.Provider value={{ microservice: 'Test' }}>
                <ArcComponentsProvider value={{ locale: 'nb-NO' }}><Controls /></ArcComponentsProvider>
            </ArcContext.Provider>,
            'button:OK',
        );
        expect(preferences().queryByRole('combobox')).to.equal(null);
        expect(preferences().getByRole('button', { name: 'Avbryt' })).to.be.instanceOf(HTMLElement);
    });
});
