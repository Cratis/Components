// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { merge } from 'ts-deepmerge';
import type { CratisComponentsMessages } from '../Common/CratisComponentsProvider';
import { catalogMessages } from './catalogMessages';
import { messageLanguage } from './messageLanguage';

type MessagePack = {
    [Group in keyof CratisComponentsMessages]-?: Required<Omit<NonNullable<CratisComponentsMessages[Group]>,
        Group extends 'filter' ? 'searchAriaLabel' : never>>;
};

const bokmalMatchModes = new Map([
    ['startsWith', 'Begynner med'],
    ['contains', 'Inneholder'],
    ['notContains', 'Inneholder ikke'],
    ['endsWith', 'Slutter med'],
    ['equals', 'Er lik'],
    ['notEquals', 'Er ikke lik'],
    ['in', 'Er en av'],
    ['between', 'Mellom'],
    ['lt', 'Mindre enn'],
    ['lte', 'Mindre enn eller lik'],
    ['gt', 'Større enn'],
    ['gte', 'Større enn eller lik'],
    ['dateIs', 'Datoen er'],
    ['dateIsNot', 'Datoen er ikke'],
    ['dateBefore', 'Før'],
    ['dateAfter', 'Etter'],
]);

const bokmal: MessagePack = {
    paginator: {
        navigation: 'Sidenavigasjon',
        first: 'Første side',
        previous: 'Forrige side',
        next: 'Neste side',
        last: 'Siste side',
        page: (page) => `Side ${page}`,
        pages: 'Sider',
        range: (start, end, total) => `${start}–${end} av ${total}`,
    },
    datePicker: {
        today: 'I dag',
        clear: 'Tøm',
        openCalendar: 'Åpne kalenderen',
        previousMonth: 'Forrige måned',
        nextMonth: 'Neste måned',
        label: 'Dato',
    },
    dropdown: {
        showOptions: 'Vis alternativer',
        clearSelection: 'Fjern valget',
    },
    dialog: {
        ok: 'OK',
        cancel: 'Avbryt',
        yes: 'Ja',
        no: 'Nei',
        close: 'Lukk',
        refused: 'Handlingen ble ikke fullført. Se over dialogen og prøv igjen.',
    },
    stepper: {
        next: 'Neste',
        previous: 'Forrige',
        submit: 'Send inn',
    },
    notifications: {
        dismiss: 'Lukk varselet',
        region: 'Varsler',
    },
    dataTable: {
        selectRow: 'Velg rad',
        selectAllRows: 'Velg alle rader',
        sortAscending: 'Stigende',
        sortDescending: 'Synkende',
        search: 'Søk …',
        searchAriaLabel: 'Søk i tabellen',
        loading: 'Laster inn …',
        failed: 'Kunne ikke laste inn data.',
        unauthorized: 'Du har ikke tilgang til å se disse dataene.',
        filteredEmpty: 'Ingen rader på denne siden samsvarer med søket.',
        filteredEmptyServer: 'Ingen rader samsvarer med søket.',
    },
    filter: {
        label: 'Filtre',
        searchPlaceholder: 'Søk …',
        searchFallback: 'Søk',
        empty: 'Ingenting å velge mellom.',
        noMatches: 'Ingen treff.',
        clearFilter: 'Nullstill filteret',
        clearRange: 'Nullstill intervallet',
        minimum: 'Laveste verdi',
        maximum: 'Høyeste verdi',
        items: 'elementer',
    },
    columnFilter: {
        filterTriggerAriaLabel: (field) => `Filtrer etter ${field}`,
        valueAriaLabel: (field) => `Filterverdi for ${field}`,
        matchModeAriaLabel: 'Sammenligning',
        matchModeLabel: (mode, defaultLabel) => bokmalMatchModes.get(mode) ?? defaultLabel,
        clear: 'Nullstill',
        apply: 'Bruk',
        true: 'Ja',
        false: 'Nei',
    },
    toolbar: {
        label: 'Verktøy',
        closeDrawer: 'Lukk',
    },
    command: {
        validationAnnouncement: (count, firstMessage) => count === 1
            ? `Det er én feil. ${firstMessage}`
            : `Det er ${count} feil. Første feil: ${firstMessage}`,
        guidFormat: 'Skriv inn en gyldig GUID.',
        guidRequired: 'Du må fylle ut feltet.',
        showPassword: 'Vis passord',
        hidePassword: 'Skjul passord',
    },
    controls: {
        remove: 'Fjern',
        removeItem: (item) => `Fjern ${item}`,
    },
    languageSelector: { label: 'Velg språk' },
};

export const usesLegacyBokmal = (locale: string | undefined) => messageLanguage(locale) === 'nb';

let warned = false;

/** @deprecated Automatic Bokmål messages will be removed in a future major release. */
export function warnLegacyBokmal(): void {
    if (warned) return;
    warned = true;
    console.warn('Automatic Bokmål messages in Cratis Components are deprecated and will be removed in a future major release. Install @cratis/components.locale.nb and supply a catalog instead.');
}

/** @deprecated Legacy automatic Bokmål registration; use a Components catalog instead. */
export const resolveBuiltinMessages = (
    locale: string | undefined,
    messages: CratisComponentsMessages | undefined,
): CratisComponentsMessages => merge.withOptions(
    { allowUndefinedOverrides: false },
    catalogMessages(undefined),
    usesLegacyBokmal(locale) ? bokmal : {},
    messages ?? {},
) as CratisComponentsMessages;
