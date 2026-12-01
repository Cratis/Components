// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useId, type ReactNode } from 'react';
import { classNames } from '../ClassNames/classNames';
import type { IconPickerBrowser } from './IconPickerBrowser';
import type { IconPickerBrowserGroup } from './IconPickerBrowserGroup';
import type { IconPickerCatalogStatus } from './IconPickerCatalogStatus';
import { IconPickerGrid, type IconPickerGridProps } from './IconPickerGrid';
import type { IconPickerLabels } from './IconPickerLabels';
import type { IconPickerParts } from './IconPickerParts';

/** Props for {@link IconPickerResults}. */
export interface IconPickerResultsProps {
    /** What the popout is showing. */
    browser: IconPickerBrowser;

    /** How many icons the catalog holds in all, before any search or filter. */
    totalCount: number;

    /** Whether the catalog is complete. */
    status: IconPickerCatalogStatus;

    /** What went wrong, when `status` is `error`. */
    error?: string;

    /** The resolved labels. */
    labels: Required<IconPickerLabels>;

    /** How many icons a compact category group lists before offering to show them all. */
    compactGroupSize: number;

    /** The props shared by every grid. */
    grid: Omit<IconPickerGridProps, 'entries' | 'label'>;

    /** Pass-through attributes. */
    parts?: IconPickerParts;
}

const State = ({ role, loading, children, parts }: { role: 'status' | 'alert'; loading?: boolean; children: ReactNode; parts?: IconPickerParts }) => (
    <div
        {...parts?.status}
        role={role}
        className={classNames('cratis-icon-picker__status', parts?.status?.className)}
        data-cratis-part='status'
        data-loading={loading || undefined}
    >
        {children}
    </div>
);

type ResultsParts = IconPickerParts | undefined;

const sectionsFor = (status: IconPickerCatalogStatus, totalCount: number, browser: IconPickerBrowser) => ({
    loading: status === 'loading',
    failed: status === 'error',
    empty: status === 'ready' && totalCount === 0,
    noResults: totalCount > 0 && browser.matchCount === 0,
    groups: browser.isGrouped && browser.matchCount > 0,
    flat: !browser.isGrouped && browser.matchCount > 0,
});

const categoryNameFor = (category: string, labels: Required<IconPickerLabels>) => (category === '' ? labels.uncategorized : category);

const groupClassName = (parts: ResultsParts) => classNames('cratis-icon-picker__group', parts?.group?.className);

const groupTitleClassName = (parts: ResultsParts) => classNames('cratis-icon-picker__group-title', parts?.groupTitle?.className);

const showAllClassName = (parts: ResultsParts) => classNames('cratis-icon-picker__link', parts?.showAll?.className);

const renderNoResults = (browser: IconPickerBrowser, labels: Required<IconPickerLabels>, parts: ResultsParts) => (
    <State role='status' parts={parts}>
        <span>{labels.noResults(browser.query.trim())}</span>
        <button type='button' className='cratis-icon-picker__link' onClick={browser.reset}>
            {labels.clearFilters}
        </button>
    </State>
);

const renderShowAll = (group: IconPickerBrowserGroup, titleId: string, { browser, labels, parts }: IconPickerResultsProps) => (
    <button
        {...parts?.showAll}
        type='button'
        aria-describedby={titleId}
        className={showAllClassName(parts)}
        data-cratis-part='showAll'
        onClick={() => browser.setCategory(group.category)}
    >
        {labels.showAll(group.entries.length)}
    </button>
);

const renderGroup = (group: IconPickerBrowserGroup, baseId: string, props: IconPickerResultsProps) => {
    const { labels, compactGroupSize, grid, parts } = props;
    const titleId = `${baseId}-${group.category}`;
    const overflow = group.entries.length > compactGroupSize;
    return (
        <section
            key={group.category}
            {...parts?.group}
            aria-labelledby={titleId}
            className={groupClassName(parts)}
            data-cratis-part='group'
        >
            <div className='cratis-icon-picker__group-header'>
                <h3
                    {...parts?.groupTitle}
                    id={titleId}
                    className={groupTitleClassName(parts)}
                    data-cratis-part='groupTitle'
                >
                    {categoryNameFor(group.category, labels)}
                </h3>
                {overflow && renderShowAll(group, titleId, props)}
            </div>
            <IconPickerGrid
                {...grid}
                entries={overflow ? group.entries.slice(0, compactGroupSize) : group.entries}
                label={categoryNameFor(group.category, labels)}
                parts={parts}
            />
        </section>
    );
};

/**
 * The popout's body: the loading, error, empty and no-results states, and the icons themselves -
 * compact category groups while browsing, or one grid while searching or inside a chosen category.
 * Icons already loaded stay listed, and stay selectable, while a catalog is still loading or has failed.
 */
export const IconPickerResults = (props: IconPickerResultsProps) => {
    const { browser, totalCount, status, error, labels, grid, parts } = props;
    const baseId = useId();
    const sections = sectionsFor(status, totalCount, browser);

    return (
        <div className='cratis-icon-picker__results'>
            {sections.loading && (
                <State role='status' loading parts={parts}>
                    {labels.loading}
                </State>
            )}
            {sections.failed && (
                <State role='alert' parts={parts}>
                    {error ?? labels.error}
                </State>
            )}
            {sections.empty && <State role='status' parts={parts}>{labels.empty}</State>}
            {sections.noResults && renderNoResults(browser, labels, parts)}
            {sections.groups && browser.groups.map(group => renderGroup(group, baseId, props))}
            {sections.flat && <IconPickerGrid {...grid} entries={browser.matches} label={labels.title} parts={parts} />}
        </div>
    );
};
