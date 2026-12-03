// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createCatalogRegistry } from '@cratis/arc/localization/catalog';
import { ArcContext } from '@cratis/arc.react';
import { Guid } from '@cratis/fundamentals';
import { DialogButtons } from '@cratis/arc.react/dialogs';
import { expect } from 'chai';
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { userEvent, within } from 'storybook/test';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { Chat, ChatAuthorKind } from '../../Chat/Kit';
import { CratisComponentsProvider, type CratisComponentsConfig } from '../../Common/CratisComponentsProvider';
import { DatePickerInput } from '../../Common/DatePickerInput';
import { TagGroup } from '../../Common/TagGroup';
import { Column } from '../../DataTables/Column';
import { DataTableCore } from '../../DataTables/DataTableCore';
import { TablePaginator } from '../../DataTables/TablePaginator';
import { Dialog } from '../../Dialogs/Dialog';
import { FilterPanel } from '../../Filter/FilterPanel';
import { toast } from '../../Notifications';
import { SchemaEditor } from '../../SchemaEditor/SchemaEditor';
import { EventsView, TimeMachine } from '../../TimeMachine';
import { ArcComponentsProvider } from '..';

const french = {
    'components.dialog.cancel': 'Annuler',
    'components.datePicker.openCalendar': 'Ouvrir le calendrier',
    'components.datePicker.label': 'Date française',
    'components.filter.label': 'Filtres',
    'components.filter.minimum': 'Minimum français',
    'components.filter.dateRangeValue': 'Date : {date}',
    'components.paginator.page': 'Numero {page}',
    'components.paginator.range': '{start} à {end} sur {total}',
    'components.paginator.first': 'Première page',
    'components.paginator.last': 'Dernière page',
    'components.columnFilter.filterTriggerAriaLabel': 'Filtrer par {field}',
    'components.columnFilter.valueAriaLabel': 'Valeur pour {field}',
    'components.columnFilter.matchModeAriaLabel': 'Règle',
    'components.dataTable.selectAllRows': 'Sélectionner toutes les lignes',
    'components.columnFilter.matchModeLabel': '{mode, select, contains {Contient} other {{defaultLabel}}}',
    'components.controls.removeItem': 'Enlever {item}',
    'components.schemaEditor.edit': 'Modifier',
    'components.chat.chat.closePanel': 'Fermer la discussion',
    'components.chat.timestamp': 'Publié le {date}',
    'components.timeMachine.nextVersion': 'Version suivante',
    'components.timeMachine.versionTimestamp': 'Version du {date} à {time}',
    'components.timeMachine.eventTimestamp': 'Événement du {date}',
    'components.notifications.dismiss': 'Ignorer',
    'components.notifications.region': 'Avis',
};

const registry = createCatalogRegistry({
    default: 'en',
    catalog: [
        { fr: () => french, es: () => ({
            ...french,
            'components.chat.timestamp': 'Publicado el {date}',
            'components.filter.minimum': 'Mínimo',
            'components.filter.dateRangeValue': 'Fecha: {date}',
            'components.timeMachine.versionTimestamp': 'Versión del {date} a las {time}',
            'components.timeMachine.eventTimestamp': 'Evento del {date}',
        }) },
    ],
});

const nothing = () => undefined;
const date = new Date('2024-01-02T13:45:00');
const lastDate = new Date('2024-01-03T13:45:00');
const tag = 'réactif {literal}';
const message = { id: Guid.create(), authorId: Guid.create(), authorKind: ChatAuthorKind.User, text: 'Bonjour', authorName: 'Sam', authorInitials: 'S', hasAvatar: false, timestamp: date };

const DatedWidgets = () => {
    const anchor = useRef<HTMLButtonElement>(null);
    return <>
        <Chat onClose={nothing} onSend={nothing} messages={[message]} />
        <EventsView events={[{ sequenceNumber: 1, type: 'Opened', occurred: date, content: {} }]} />
        <TimeMachine versions={[{ id: '1', timestamp: date, label: 'Entry', content: <div>Details</div>, events: [] }]} />
        <button ref={anchor}>Open</button>
        <FilterPanel anchorRef={anchor} isOpen filters={[{ key: 'day', label: 'Day', type: 'date', numericRange: {
            min: date.getTime(), max: lastDate.getTime(), histogram: [{ start: date.getTime(), end: lastDate.getTime(), count: 1 }],
        } }]} expandedFilterKey='day' filterValues={{}} rangeValues={{}}
            onClose={nothing} onExpandedFilterChange={nothing} onFilterClear={nothing} onFilterToggle={nothing} onRangeChange={nothing} />
    </>;
};

const page = (ariaLabels?: React.ComponentProps<typeof TablePaginator>['ariaLabels']) => (
    <TablePaginator page={0} pageCount={3} pageLinks totalItems={22} pageSize={10} onPageChange={nothing} ariaLabels={ariaLabels} />
);

let container: HTMLElement;
let root: Root;
const body = () => within(document.body);
const assertButton = (name: string | RegExp) => expect(body().getByRole('button', { name })).to.be.instanceOf(HTMLElement);

beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    HTMLElement.prototype.scrollIntoView ??= nothing;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => { toast.dismiss(); root.unmount(); });
    container.remove();
});

describe('when using a third-language Components catalog', () => {
    it('should label the dialog and calendar in their overlay', async () => {
        const catalog = await registry.load('fr-FR');
        await act(async () => root.render(
            <CratisComponentsProvider value={{ locale: 'fr-FR', catalog }}>
                <Dialog title='Options' buttons={DialogButtons.OkCancel}>
                    <DatePickerInput value={null} onChange={nothing} />
                </Dialog>
            </CratisComponentsProvider>,
        ));
        const dialog = within(body().getByRole('dialog', { name: 'Options' }));
        for (const name of ['Annuler', 'Ouvrir le calendrier Date française']) {
            expect(dialog.getByRole('button', { name })).to.be.instanceOf(HTMLElement);
        }
    });

    it('should format paginator and removal templates and honor literal instance and provider overrides', async () => {
        const catalog = await registry.load('fr');
        await act(async () => root.render(
            <CratisComponentsProvider value={{ locale: 'fr', catalog,
                locales: { fr: { aria: { firstPageLabel: 'Legacy first', lastPageLabel: 'Legacy last' } } },
                messages: { paginator: { first: 'Configured first' } },
            }}>
                {page({ first: 'Instance first' })}
                {page({ page: (number) => `Configured {literal} ${number}` })}
                <TagGroup value={[tag]} onChange={nothing} aria-label='Tags' />
            </CratisComponentsProvider>,
        ));
        for (const name of ['Instance first', 'Configured first', 'Numero 2', 'Configured {literal} 2', `Enlever ${tag} ${tag}`]) assertButton(name);
        expect(body().getAllByRole('button', { name: 'Legacy last' })).to.have.length(2);
        expect(body().getAllByText('1 à 10 sur 22')).to.have.length(2);
    });

    it('should label the portaled column filter using the field and selected match mode', async () => {
        const catalog = await registry.load('fr');
        await act(async () => root.render(<CratisComponentsProvider value={{ locale: 'fr', catalog }}>
            <DataTableCore data={[{ id: 1, status: 'open' }]} dataKey='id' emptyMessage='No rows' selectionMode='multiple'
                defaultFilters={{ status: { value: 'open', matchMode: 'contains' } }}>
                <Column selectionMode='multiple' />
                <Column field='status' header='Status' filter />
            </DataTableCore>
        </CratisComponentsProvider>));
        expect(body().getByRole('checkbox', { name: 'Sélectionner toutes les lignes' })).to.be.instanceOf(HTMLElement);
        await act(async () => userEvent.click(body().getByRole('button', { name: 'Filtrer par status' })));
        expect(body().getByRole('textbox', { name: 'Valeur pour status' })).to.be.instanceOf(HTMLElement);
        expect(body().getByRole('button', { name: 'Contient Règle' })).to.be.instanceOf(HTMLElement);
    });

    it('should render schema actions and portaled notification controls', async () => {
        const catalog = await registry.load('fr');
        await act(async () => root.render(<CratisComponentsProvider value={{ locale: 'fr', catalog }} toaster>
            <SchemaEditor schema={{ type: 'object', properties: {} }} />
        </CratisComponentsProvider>));
        await act(async () => { toast({ title: 'Saved' }); });
        assertButton('Modifier');
        const notifications = within(body().getByRole('region', { name: 'Avis' }));
        expect(notifications.getByRole('button', { name: 'Ignorer' })).to.be.instanceOf(HTMLElement);
    });

    it('should switch chat, TimeMachine, and date-range wording in place without changing their date formats', async () => {
        const formatLocale = 'de-DE';
        for (const [locale, posted, version, event, minimum, range] of [
            ['fr', 'Publié le', 'Version du {date} à {time}', 'Événement du', 'Minimum français', 'Date :'],
            ['es', 'Publicado el', 'Versión del {date} a las {time}', 'Evento del', 'Mínimo', 'Fecha:'],
        ]) {
            const catalog = await registry.load(locale);
            await act(async () => root.render(
                <ArcContext.Provider value={{ microservice: 'Example', locale: { locale, formatLocale, supported: ['fr', 'es'], setLocale: nothing } }}>
                    <ArcComponentsProvider value={{ catalog }}><DatedWidgets /></ArcComponentsProvider>
                </ArcContext.Provider>,
            ));
            assertButton('Fermer la discussion');
            assertButton('Version suivante');
            assertButton(version.replace('{date}', date.toLocaleDateString(formatLocale, { month: 'short', day: 'numeric', year: 'numeric' }))
                .replace('{time}', date.toLocaleTimeString(formatLocale, { hour: 'numeric', minute: '2-digit' })));
            expect(body().getByText(`${posted} ${date.toLocaleDateString(formatLocale, { month: 'short', day: 'numeric' })}`)).to.be.instanceOf(HTMLElement);
            expect(body().getByText(`${event} ${date.toLocaleString(formatLocale)}`)).to.be.instanceOf(HTMLElement);
            const filters = within(body().getByRole('dialog', { name: 'Filtres' }));
            expect(filters.getByRole('slider', { name: minimum }).getAttribute('aria-valuetext')).to.equal(`${range} ${date.toLocaleString(formatLocale)}`);
        }
    });
});

describe('when selecting the locale for native dates', () => {
    it.each<[string, CratisComponentsConfig, string]>([
        ['the browser locale', {}, 'ja-JP'],
        ['the configured UI locale', { locale: 'de-DE' }, 'de-DE'],
        ['the formatting locale over the UI locale', { locale: 'de-DE', formatLocale: 'fr-FR' }, 'fr-FR'],
    ])('should format chat, event, and range dates using %s', async (_example, value, expectedLocale) => {
        const methods = ['toLocaleDateString', 'toLocaleString'] as const;
        const mocks = methods.map((method) => {
            const original = Date.prototype[method];
            return vi.spyOn(Date.prototype, method).mockImplementation(function (this: Date, locale, options) {
                return original.call(this, locale ?? 'ja-JP', options);
            });
        });
        try {
            const catalog = await registry.load('fr');
            await act(async () => root.render(
                <CratisComponentsProvider value={{ ...value, catalog }}><DatedWidgets /></CratisComponentsProvider>,
            ));
            const dateTime = date.toLocaleString(expectedLocale);
            const shortDate = date.toLocaleDateString(expectedLocale, { month: 'short', day: 'numeric' });
            expect(body().getByText(`Publié le ${shortDate}`)).to.be.instanceOf(HTMLElement);
            expect(body().getByText(`Événement du ${dateTime}`)).to.be.instanceOf(HTMLElement);
            const filters = within(body().getByRole('dialog', { name: 'Filtres' }));
            expect(filters.getByRole('slider', { name: 'Minimum français' }).getAttribute('aria-valuetext')).to.equal(`Date : ${dateTime}`);
        } finally {
            for (const mock of mocks) mock.mockRestore();
        }
    });
});

describe('when selecting Bokmål', () => {
    it.each([
        ['without a registered pack', false, 'Next page'],
        ['with the opt-in pack', true, 'Neste side'],
    ] as const)('should render the supported language %s', async (_scenario, installed, nextPage) => {
        const registry = createCatalogRegistry({ default: 'en', catalog: installed ? [{ nb: () => import('@cratis/components.locale.nb') }] : [] });
        const catalog = await registry.load('nb-NO');
        await act(async () => root.render(<ArcComponentsProvider value={{ locale: 'nb-NO', catalog }}>{page()}</ArcComponentsProvider>));
        assertButton(nextPage);
    });

    it('should still auto-register legacy Bokmål and warn only once', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(nothing);
        try {
            const locale = { locale: 'nb-NO', formatLocale: 'de-DE', supported: ['en', 'nb-NO'], setLocale: nothing };
            await act(async () => root.render(<ArcContext.Provider value={{ microservice: 'Example', locale }}>
                <ArcComponentsProvider>{page()}</ArcComponentsProvider>
                <ArcComponentsProvider><TagGroup aria-label='Tags' value={['Ada']} onChange={nothing} /></ArcComponentsProvider>
            </ArcContext.Provider>));
            assertButton('Neste side');
            assertButton('Fjern Ada Ada');
            expect(warn.mock.calls.filter(([message]) => String(message).includes('deprecated'))).to.have.length(1);
        } finally {
            warn.mockRestore();
        }
    });
});
