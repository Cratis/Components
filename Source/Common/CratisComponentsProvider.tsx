// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useMemo, type ReactNode } from 'react';
import { I18nProvider } from 'react-aria-components/I18nProvider';
import { RouterProvider } from 'react-aria-components';
import { merge } from 'ts-deepmerge';
import { Toaster, type ToasterProps } from '../Notifications/Toaster';
import { unstable_RendererRoot } from '../renderer/RendererContext';
import type { CratisRendererSetup, unstable_UiLibrary } from '../renderer/manifest';
import type { CratisOverlayEnvironment } from '../renderer/overlayEnvironment';
import { ConfiguredDateLocaleContext, CratisComponentsContext } from '../configuration/CratisComponentsContext';
import { canonicalLocale } from '../configuration/useFormattingLocale';
import { cratisDefaults } from '../configuration/CratisComponentsDefaults';
import { resolveBuiltinMessages, usesLegacyBokmal, warnLegacyBokmal } from '../configuration/builtinMessages';
import { catalogMessages } from '../configuration/catalogMessages';
import type { ComponentsCatalog } from '../Localization/ComponentsCatalog';
import type { DialogHeaderActionsRenderer } from '../configuration/DialogHeaderActionsRenderer';
import { withLegacyLocaleMessages } from './legacyLocaleMessages';

const RendererRoot = unstable_RendererRoot;

export { cratisDefaults } from '../configuration/CratisComponentsDefaults';
export { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';

/** Localizable labels owned by the Cratis paginator. */
export interface CratisPaginatorMessages {
    /** Pagination navigation-region name. */
    navigation?: string;
    /** First-page action label. */
    first?: string;
    /** Previous-page action label. */
    previous?: string;
    /** Next-page action label. */
    next?: string;
    /** Last-page action label. */
    last?: string;
    /** Builds a numbered page button's accessible name from its one-based page number. */
    page?: (page: number) => string;
    /** Accessible name for the numbered-page group. */
    pages?: string;
    /** Builds the visible range text from the one-based start, the clamped end and the total. Defaults to `start–end of total`. */
    range?: (start: number, end: number, total: number) => string;
}

/** Localizable labels owned by the Cratis date picker composition. */
export interface CratisDatePickerMessages {
    /** Today action label. */
    today?: string;
    /** Clear action label. */
    clear?: string;
    /** Calendar-trigger label. */
    openCalendar?: string;
    /** Previous-month action label. */
    previousMonth?: string;
    /** Next-month action label. */
    nextMonth?: string;
    /**
     * Accessible name for the segmented date input when neither an explicit
     * `aria-label` nor a `placeholder` is supplied. Previously an orphaned
     * `'Date'` literal with no override path.
     */
    label?: string;
}

/** Localizable labels owned by the Cratis {@link Dropdown} composition. */
export interface CratisDropdownMessages {
    /** Accessible name for the options-popover trigger. */
    showOptions?: string;
    /** Accessible name for the clear-selection action. */
    clearSelection?: string;
}

/**
 * Localizable action and dismissal labels shared by every Cratis-owned dialog
 * surface — {@link Dialog}, {@link CommandDialog}, and {@link StepperCommandDialog}.
 */
export interface CratisDialogMessages {
    /** Primary confirmation label (the `Ok` action in `DialogButtons.Ok*`). */
    ok?: string;
    /** Cancellation label (the `Cancel` action, and the Stepper footer Cancel). */
    cancel?: string;
    /** Affirmative label (the `Yes` action in `DialogButtons.YesNo*`). */
    yes?: string;
    /** Negative label (the `No` action in `DialogButtons.YesNo*`). */
    no?: string;
    /** Accessible name for the header close (×) action. */
    close?: string;
    /**
     * Polite announcement made when a confirm is refused and the dialog stays open
     * (validation failure or business rule). Defaults to
     * 'The action was not completed. Review the dialog and try again.'
     */
    refused?: string;
}

/** Localizable navigation labels owned by {@link CommandStepper} / {@link StepperCommandDialog}. */
export interface CratisStepperMessages {
    /** Advance-to-next-step action label. */
    next?: string;
    /** Return-to-previous-step action label. */
    previous?: string;
    /** Final-step submit action label. */
    submit?: string;
}

/** Localizable labels owned by the Cratis {@link Toaster}. */
export interface CratisNotificationsMessages {
    /** Accessible name for a toast's dismiss action. */
    dismiss?: string;
    /** Accessible name for the toast region landmark. */
    region?: string;
}

/** Localizable labels owned by the Cratis {@link DataTableCore} composition. */
export interface CratisDataTableMessages {
    /** Accessible name for a single-selection row control. */
    selectRow?: string;
    /** Accessible name for the select-all control in a multiple-selection header. */
    selectAllRows?: string;
    /** Audible ascending sort direction in card controls. Defaults to 'Ascending'. */
    sortAscending?: string;
    /** Audible descending sort direction in card controls. Defaults to 'Descending'. */
    sortDescending?: string;
    /** Placeholder for the loaded-page search input. */
    search?: string;
    /** Accessible name for the loaded-page search input. */
    searchAriaLabel?: string;
    /** Message shown while loading an empty table. */
    loading?: string;
    /** Message shown when a query fails. */
    failed?: string;
    /** Message shown when a query denies access. */
    unauthorized?: string;
    /** Message shown when a search or filter leaves no rows on the loaded page. */
    filteredEmpty?: string;
    /** Message shown when a search or filter leaves no rows in server mode. */
    filteredEmptyServer?: string;
}

/** Localizable accessible names for the Cratis filter panel and its searches. */
export interface CratisFilterMessages {
    /** FilterPanel dialog name. Defaults to 'Filters'. */
    label?: string;
    /**
     * Search-input name for FilterPanel, its option groups, and standalone CheckboxListFilter.
     * Unset in the built-in packs so the effective search placeholder can name the input.
     * PivotViewer supplies group-specific names instead of using this shared name for its groups.
     */
    searchAriaLabel?: string;
    /** Search placeholder for the panel and option groups. */
    searchPlaceholder?: string;
    /** Accessible name when the search has no nonempty label or placeholder. */
    searchFallback?: string;
    /** Message when the options list is empty. */
    empty?: string;
    /** Message when a search matches none of the options. */
    noMatches?: string;
    /** Accessible name for the clear-filter button. */
    clearFilter?: string;
    /** Accessible name for the clear-range button. */
    clearRange?: string;
    /** Accessible name for the lower-bound slider. */
    minimum?: string;
    /** Accessible name for the upper-bound slider. */
    maximum?: string;
    /** Unit shown after the histogram bar count. */
    items?: string;
}

/** Localizable labels owned by the Cratis column-filter popup. */
export interface CratisColumnFilterMessages {
    /** Builds the filter-trigger accessible name from the effective field. */
    filterTriggerAriaLabel?: (field: string) => string;
    /** Builds the value-control accessible name from the effective field. */
    valueAriaLabel?: (field: string) => string;
    /** Accessible name for the match-mode selector. */
    matchModeAriaLabel?: string;
    /** Localizes a match mode while retaining its default label as fallback input. */
    matchModeLabel?: (mode: string, defaultLabel: string) => string;
    /** Clear action label. */
    clear?: string;
    /** Apply action label. */
    apply?: string;
    /** Boolean true option label. */
    true?: string;
    /** Boolean false option label. */
    false?: string;
}

/** Localizable labels owned by the Cratis {@link Toolbar} composition. */
export interface CratisToolbarMessages {
    /** Accessible toolbar name used when neither `aria-label` nor `aria-labelledby` is supplied. */
    label?: string;
    /** Accessible name of the close button in a drawer {@link ToolbarFolder}. Defaults to 'Close'. */
    closeDrawer?: string;
}

/** Components-owned command validation and field feedback. */
export interface CratisCommandMessages {
    /** Builds a refused submission announcement from the problem count and the first validation message. */
    validationAnnouncement?: (count: number, firstMessage: string) => string;
    /** Error shown when a GUID field contains an invalid value. */
    guidFormat?: string;
    /** Error shown when a required GUID field is empty. */
    guidRequired?: string;
    /** Accessible name for the button that reveals a password. */
    showPassword?: string;
    /** Accessible name for the button that conceals a password. */
    hidePassword?: string;
}

/** Localizable names for shared value controls. */
export interface CratisControlMessages {
    /** Accessible name for the remove button in a Chip. */
    remove?: string;
    /** Builds the accessible name for removing a named item in a TagGroup or ChipsField. */
    removeItem?: (item: string) => string;
}

/** Localizable names for the language selector. */
export interface CratisLanguageSelectorMessages {
    /** Accessible name for the language selector. */
    label?: string;
}

/** Components-owned message groups. */
export interface CratisComponentsMessages {
    /** Paginator labels. */
    paginator?: CratisPaginatorMessages;
    /** Date-picker labels. */
    datePicker?: CratisDatePickerMessages;
    /** Dropdown labels. */
    dropdown?: CratisDropdownMessages;
    /** Dialog action/dismissal labels shared by Dialog, CommandDialog, and StepperCommandDialog. */
    dialog?: CratisDialogMessages;
    /** Stepper navigation labels shared by CommandStepper and StepperCommandDialog. */
    stepper?: CratisStepperMessages;
    /** Toaster labels. */
    notifications?: CratisNotificationsMessages;
    /** DataTable search, selection, and query-state messages. */
    dataTable?: CratisDataTableMessages;
    /** FilterPanel dialog and search-input accessible names. */
    filter?: CratisFilterMessages;
    /** Column-filter popup labels and match-mode copy. */
    columnFilter?: CratisColumnFilterMessages;
    /** Toolbar accessible-name fallback. */
    toolbar?: CratisToolbarMessages;
    /** Command validation and field feedback. */
    command?: CratisCommandMessages;
    /** Shared value-control labels. */
    controls?: CratisControlMessages;
    /** Language selector labels. */
    languageSelector?: CratisLanguageSelectorMessages;
}

/**
 * Components-owned icon vocabulary. Every name is a concept the library draws in more than one
 * place; registering one replaces that concept's built-in glyph everywhere it is drawn, without
 * touching the surrounding element, its part, or its accessible name.
 *
 * Resolution per site is `per-component prop → provider icon → built-in glyph`: a named prop such
 * as `Dialog`'s `closeIcon` means "this one call site" and keeps winning, while the provider
 * replaces the built-in default for the whole product. Registering nothing renders exactly what the
 * library renders today, because the built-in glyph stays at its call site and is never part of
 * {@link cratisDefaults}.
 *
 * A name registered as `null` draws no glyph while the button, its part, and its accessible name
 * remain — the same meaning `closeIcon={null}` already has.
 */
export interface CratisComponentsIcons {
    /** Dismissal mark. Drawn by `Dialog`'s header close, `Toaster`'s dismiss, `ChatSidebar`, the `Chat` panel, and the PivotViewer detail panel. Defaults to `×`. */
    close?: ReactNode;
    /** Remove-this-value mark. Drawn by `TagGroup`'s tag remove, `Chip`'s remove control, and `CommandForm`'s chips field. Defaults to `×`. */
    remove?: ReactNode;
    /** Expand/collapse chevron on a closed-by-default surface. Drawn by `Dropdown`'s trigger and `ComboBox`'s trigger. Defaults to `⌄` (`▾` in `ComboBox`). */
    expand?: ReactNode;
    /** Ascending sort indicator. Drawn by `DataTableCore`'s sortable column header. Defaults to `▲`. */
    sortAscending?: ReactNode;
    /** Descending sort indicator. Drawn by `DataTableCore`'s sortable column header. Defaults to `▼`. */
    sortDescending?: ReactNode;
    /** Step-backwards mark. Drawn by `TablePaginator`'s previous page and the date picker's previous month. Defaults to `‹`. */
    previous?: ReactNode;
    /** Step-forwards mark. Drawn by `TablePaginator`'s next page and the date picker's next month. Defaults to `›`. */
    next?: ReactNode;
    /** Clear-the-current-value mark. Drawn by `Dropdown`'s clear-selection action and the PivotViewer filter panel's clear action. Defaults to `×`. */
    clear?: ReactNode;
}

interface LegacyLocaleMessages {
    today?: string;
    clear?: string;
    aria?: {
        navigation?: string;
        firstPageLabel?: string;
        prevPageLabel?: string;
        nextPageLabel?: string;
        lastPageLabel?: string;
    };
    [message: string]: unknown;
}

/** Application routing callbacks used by Components links. */
export interface CratisComponentsRouter {
    /** Navigate to the original link destination for an ordinary same-origin activation. */
    navigate: (href: string) => void;
    /** Resolve a destination to the rendered href, for example to include a router basename. */
    useHref?: (href: string) => string;
}

/** Renderer-independent application configuration for Components. */
export interface CratisComponentsConfig {
    /** Optional client-side router. Omit to retain native or inherited routing behavior. */
    router?: CratisComponentsRouter;
    /** BCP 47 locale used by React Aria for UI language and interaction announcements. */
    locale?: string;
    /** BCP 47 regional locale for date and number formatting. Defaults to the UI locale. */
    formatLocale?: string;
    /** Cratis-owned labels not supplied by the platform's internationalization APIs. */
    messages?: CratisComponentsMessages;
    /** Translator for the active UI language. Used after explicit messages and legacy locales, before English. */
    catalog?: ComponentsCatalog;
    /** Cratis-owned icon vocabulary replacing the built-in glyphs the library draws. */
    icons?: CratisComponentsIcons;
    /**
     * App-wide dialog header actions, set through the provider's `dialogHeaderActions` prop. Read by
     * `Dialog`, `CommandDialog` and `StepperCommandDialog`.
     */
    dialogHeaderActions?: DialogHeaderActionsRenderer;
    /**
     * @deprecated Use {@link messages}; React Aria supplies its own locale data.
     */
    locales?: Record<string, LegacyLocaleMessages>;
}

/** Props for the application-root Components provider. */
export interface CratisComponentsProviderProps {
    /** Locale and Components-owned messages. */
    value?: CratisComponentsConfig;
    /** @deprecated Supply `value.catalog` instead. Automatic Bokmål support will be removed in a future major release. */
    messagePacks?: 'builtin';
    /**
     * Registers header actions once for every dialog. The renderer receives each dialog's
     * `DialogHeaderContext`, and may return `null` to hide itself for that dialog. The result
     * renders before the close button, next to any per-dialog `headerActions`; a dialog opts out
     * with `hideGlobalHeaderActions`.
     */
    dialogHeaderActions?: DialogHeaderActionsRenderer;
    /** Mounts the global toaster with defaults or explicit options. */
    toaster?: boolean | ToasterProps;
    /**
     * Selects one stable presentation library. The broader generic manifest and ordered,
     * last-wins composition form remain experimental.
     */
    library?: unstable_UiLibrary | readonly unstable_UiLibrary[];
    /** Experimental profile-promise behavior. Defaults to strict. */
    libraryMode?: 'strict' | 'degrade';
    /** Terminal slot fallback behavior. Defaults to the built-in Core implementation. */
    rendererFallback?: 'core' | 'throw';
    /** Host environment for overlay portal containers. */
    overlayEnvironment?: CratisOverlayEnvironment;
    /**
     * Non-secret renderer setup attestations. Values are booleans so credentials and license
     * tokens never cross the Components provider boundary.
     */
    rendererSetup?: CratisRendererSetup;
    /** Application content. */
    children: ReactNode;
}

/**
 * Deep-merges consumer configuration over {@link cratisDefaults}.
 *
 * `icons` merges by name only. An icon value is an opaque node — often a React element — so it is
 * carried over by identity instead of being deep-merged into, while a partial map still leaves every
 * unregistered name to its built-in glyph.
 */
export const mergeCratisComponentsConfig = (
    value: CratisComponentsConfig | undefined,
): CratisComponentsConfig => {
    const { catalog, icons, ...rest } = value ?? {};
    const merged = merge(cratisDefaults, rest) as CratisComponentsConfig;
    if (catalog) merged.catalog = catalog;
    return icons ? { ...merged, icons: { ...cratisDefaults.icons, ...icons } } : merged;
};

const validLocale = (locale: string | undefined) => {
    if (!locale) return 'en-US';
    try {
        return new Intl.Locale(locale).toString();
    } catch {
        return 'en-US';
    }
};

function resolveProviderConfig(
    value: CratisComponentsConfig | undefined,
    messagePacks: CratisComponentsProviderProps['messagePacks'],
    headerActions: DialogHeaderActionsRenderer | undefined,
): CratisComponentsConfig {
    const merged = mergeCratisComponentsConfig(value);
    if (merged.catalog) {
        merged.messages = merge.withOptions(
            { allowUndefinedOverrides: false }, catalogMessages(merged.catalog), value?.messages ?? {},
        ) as CratisComponentsMessages;
    } else if (messagePacks === 'builtin') {
        merged.messages = resolveBuiltinMessages(merged.locale, value?.messages);
    }
    const config = withLegacyLocaleMessages(merged, value?.messages);
    return headerActions ? { ...config, dialogHeaderActions: headerActions } : config;
}

function useLegacyBokmalWarning(config: CratisComponentsConfig, messagePacks: CratisComponentsProviderProps['messagePacks']) {
    const legacyBokmal = messagePacks === 'builtin' && !config.catalog && usesLegacyBokmal(config.locale);
    useEffect(() => {
        if (legacyBokmal) warnLegacyBokmal();
    }, [legacyBokmal]);
}

/** Application root for locale, labels, and the optional app-wide toaster. */
export const CratisComponentsProvider = ({
    value,
    messagePacks,
    dialogHeaderActions,
    toaster,
    library,
    libraryMode,
    rendererFallback,
    overlayEnvironment,
    rendererSetup,
    children,
}: CratisComponentsProviderProps) => {
    const resolved = useMemo(
        () => resolveProviderConfig(value, messagePacks, dialogHeaderActions),
        [value, messagePacks, dialogHeaderActions],
    );
    useLegacyBokmalWarning(resolved, messagePacks);
    const dateLocale = canonicalLocale(value?.formatLocale) ?? canonicalLocale(value?.locale);

    const content = (
        <I18nProvider locale={validLocale(resolved.locale)}>
            {children}
            {toaster && <Toaster {...(typeof toaster === 'object' ? toaster : {})} />}
        </I18nProvider>
    );

    return (
        <RendererRoot
            library={library}
            libraryMode={libraryMode}
            rendererFallback={rendererFallback}
            overlayEnvironment={overlayEnvironment}
            rendererSetup={rendererSetup}
        >
            <CratisComponentsContext.Provider value={resolved}>
                <ConfiguredDateLocaleContext.Provider value={dateLocale}>
                    {resolved.router ? (
                        <RouterProvider navigate={resolved.router.navigate} useHref={resolved.router.useHref}>
                            {content}
                        </RouterProvider>
                    ) : content}
                </ConfiguredDateLocaleContext.Provider>
            </CratisComponentsContext.Provider>
        </RendererRoot>
    );
};
