// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useRef } from 'react';
import { FaXmark } from 'react-icons/fa6';
import { Dialog, type DialogProps } from 'react-aria-components/Dialog';
import { Heading } from 'react-aria-components/Heading';
import { classNames } from '../ClassNames/classNames';
import type { IconPickerAllowed } from './IconPickerAllowed';
import type { IconPickerBrowser } from './IconPickerBrowser';
import type { IconPickerCatalog } from './IconPickerCatalog';
import { IconPickerCategoryFilter } from './IconPickerCategoryFilter';
import type { IconPickerEntry } from './IconPickerEntry';
import type { IconPickerLabels } from './IconPickerLabels';
import type { IconPickerLibrary } from './IconPickerLibrary';
import { IconPickerLibraryFilter } from './IconPickerLibraryFilter';
import type { IconPickerParts } from './IconPickerParts';
import { IconPickerResults } from './IconPickerResults';
import { IconPickerSearch } from './IconPickerSearch';
import type { IconPickerValue } from './IconPickerValue';
import { iconPickerIdentity } from './iconPickerIdentity';
import { isIconPickerAllowed } from './isIconPickerAllowed';
import { useIconPickerBrowser } from './useIconPickerBrowser';

/** Props for {@link IconPickerPopout}. */
export interface IconPickerPopoutProps {
    /** The catalog to browse. */
    catalog: IconPickerCatalog;

    /** The current selection, if any. */
    value: IconPickerValue | null | undefined;

    /** The field's restriction, if any. */
    allowed?: IconPickerAllowed;

    /** The resolved labels. */
    labels: Required<IconPickerLabels>;

    /** How many icons a compact category group lists before offering to show them all. */
    compactGroupSize: number;

    /** Picks an icon. */
    onChoose: (entry: IconPickerEntry) => void;

    /** Dismisses the popout without picking. */
    onClose: () => void;

    /** Pass-through attributes. */
    parts?: IconPickerParts;
}

type Labels = Required<IconPickerLabels>;

const libraryNameIn = (libraries: readonly IconPickerLibrary[], id: string) => libraries.find(library => library.id === id)?.name ?? id;

/** The category filter as the summary states it: icons with no category go by the uncategorized label. */
const categoryNameFor = (category: string | undefined, uncategorizedLabel: string) => (category === '' ? uncategorizedLabel : category);

const hasCredit = (library: IconPickerLibrary) => library.attribution !== undefined || library.version !== undefined;

/** The libraries to credit: those with an attribution or version, narrowed to the library filter when one is active. */
const creditedLibraries = (libraries: readonly IconPickerLibrary[], selectedLibrary: string | undefined) =>
    libraries.filter(library => (selectedLibrary === undefined || library.id === selectedLibrary) && hasCredit(library));

/** Moves focus from the search field to the grid's tab stop, or to its first icon when no tab stop is rendered yet. */
const focusResults = (results: HTMLDivElement | null) =>
    (
        results?.querySelector<HTMLElement>('[role="option"][tabindex="0"]') ??
        results?.querySelector<HTMLElement>('[role="option"]')
    )?.focus();

const renderHeader = (labels: Labels, onClose: () => void, parts: IconPickerParts | undefined) => (
    <div className='cratis-icon-picker__header'>
        <Heading
            {...parts?.title}
            slot='title'
            className={classNames('cratis-icon-picker__title', parts?.title?.className)}
            data-cratis-part='title'
        >
            {labels.title}
        </Heading>
        <button
            {...parts?.close}
            type='button'
            aria-label={labels.close}
            className={classNames('cratis-icon-picker__close', parts?.close?.className)}
            data-cratis-part='close'
            onClick={onClose}
        >
            <FaXmark aria-hidden='true' focusable='false' />
        </button>
    </div>
);

const renderFilters = (
    libraries: readonly IconPickerLibrary[],
    browser: IconPickerBrowser,
    labels: Labels,
    parts: IconPickerParts | undefined,
) => {
    const hasSeveralLibraries = libraries.length > 1;
    const hasCategories = browser.categories.length > 0;
    if (!hasSeveralLibraries && !hasCategories) return false;
    return (
        <div className='cratis-icon-picker__filters'>
            {hasSeveralLibraries && (
                <IconPickerLibraryFilter
                    libraries={libraries}
                    selected={browser.library}
                    onSelect={browser.setLibrary}
                    label={labels.library}
                    allLabel={labels.allLibraries}
                    parts={parts}
                />
            )}
            {hasCategories && (
                <IconPickerCategoryFilter
                    categories={browser.categories}
                    selected={browser.category}
                    onSelect={browser.setCategory}
                    label={labels.categories}
                    allLabel={labels.allCategories}
                    uncategorizedLabel={labels.uncategorized}
                    parts={parts}
                />
            )}
        </div>
    );
};

const renderSummary = (catalog: IconPickerCatalog, browser: IconPickerBrowser, labels: Labels, parts: IconPickerParts | undefined) =>
    catalog.icons.length > 0 && (
        <p
            {...parts?.summary}
            role='status'
            className={classNames('cratis-icon-picker__summary', parts?.summary?.className)}
            data-cratis-part='summary'
        >
            {labels.summary({
                count: browser.matchCount,
                query: browser.query.trim(),
                category: categoryNameFor(browser.category, labels.uncategorized),
                library: browser.library === undefined ? undefined : libraryNameIn(catalog.libraries, browser.library),
            })}
        </p>
    );

const renderCredits = (credited: readonly IconPickerLibrary[], labels: Labels, parts: IconPickerParts | undefined) =>
    credited.length > 0 && (
        <div className='cratis-icon-picker__credits'>
            {credited.map(library => (
                <p
                    key={library.id}
                    {...parts?.attribution}
                    className={classNames('cratis-icon-picker__attribution', parts?.attribution?.className)}
                    data-cratis-part='attribution'
                >
                    {labels.credit(library.name, library.version, library.attribution)}
                </p>
            ))}
        </div>
    );

/**
 * The content of the popout (or sheet): title and close, search, library and category filters, the
 * statement of what is showing, the icons, and the libraries' credits. It owns the search and filter
 * state, which therefore starts fresh each time the popout opens.
 */
export const IconPickerPopout = ({
    catalog,
    value,
    allowed,
    labels,
    compactGroupSize,
    onChoose,
    onClose,
    parts,
}: IconPickerPopoutProps) => {
    const browser = useIconPickerBrowser(catalog.icons);
    const results = useRef<HTMLDivElement>(null);
    const hasSeveralLibraries = catalog.libraries.length > 1;

    return (
        <Dialog
            // SAFETY: spread only onto a React Aria Dialog, which narrows `role` to the dialog roles.
            {...(parts?.dialog as unknown as DialogProps | undefined)}
            className={classNames('cratis-icon-picker__dialog', parts?.dialog?.className)}
            data-cratis-part='dialog'
        >
            {renderHeader(labels, onClose, parts)}
            <IconPickerSearch
                value={browser.query}
                onChange={browser.setQuery}
                label={labels.search}
                placeholder={labels.searchPlaceholder}
                clearLabel={labels.clearSearch}
                onMoveToResults={() => focusResults(results.current)}
                parts={parts}
            />
            {renderFilters(catalog.libraries, browser, labels, parts)}
            {renderSummary(catalog, browser, labels, parts)}
            <div ref={results} className='cratis-icon-picker__body'>
                <IconPickerResults
                    browser={browser}
                    totalCount={catalog.icons.length}
                    status={catalog.status ?? 'ready'}
                    error={catalog.error}
                    labels={labels}
                    compactGroupSize={compactGroupSize}
                    grid={{
                        selectedIdentity: value ? iconPickerIdentity(value) : undefined,
                        isAllowed: entry => isIconPickerAllowed(entry, allowed),
                        providerName: library => (hasSeveralLibraries ? libraryNameIn(catalog.libraries, library) : undefined),
                        deprecatedLabel: labels.deprecated,
                        notAllowedLabel: labels.notAllowed,
                        onChoose,
                    }}
                    parts={parts}
                />
            </div>
            {renderCredits(creditedLibraries(catalog.libraries, browser.library), labels, parts)}
        </Dialog>
    );
};
