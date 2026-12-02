// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react';
import type { FilterOption } from './types';
import { useOptionListOverflow } from './useOptionListOverflow';
import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';

/**
 * Props for {@link CheckboxListFilter}.
 */
export interface CheckboxListFilterProps {
    /** Everything that can be picked. */
    options: FilterOption[];
    /** Keys of the currently selected options. */
    selected: Set<string>;
    /** Allow selecting more than one option (checkbox behaviour). Defaults to false (radio behaviour). */
    multi?: boolean;
    /** Called with the toggled option's key whenever a row is picked. */
    onToggle: (optionKey: string) => void;
    /**
     * Whether to show a search box for narrowing the list by label.
     *
     * - `true` always shows it.
     * - `false` never shows it, no matter how long the list gets.
     * - `undefined` (the default) shows it only when there are more options than fit inside the
     *   list's box - the search box grows out of the list needing one, rather than the caller
     *   having to predict that ahead of time.
     */
    searchable?: boolean;
    /** Placeholder text for the search input. Defaults to 'Search…'. */
    searchPlaceholder?: string;
    /** Accessible name for the search input. Falls back to `messages.filter.searchAriaLabel`, its placeholder, then 'Search'. */
    searchAriaLabel?: string;
    /** Focus the search when visible. FilterPanel enables this only for expanded groups. Defaults to false. */
    autoFocusSearch?: boolean;
    /** Shown in place of the list when there are no options at all. */
    emptyMessage?: string;
    /** Shown in place of the list when a search matches nothing. */
    noMatchesMessage?: string;
    /**
     * The `name` attribute grouping single-select (`multi={false}`) options into one radio group.
     * Generated automatically when omitted; only needs to be supplied to coordinate with markup
     * outside this component.
     */
    name?: string;
}

function renderOptionCount(count: number | undefined): string | number {
    return typeof count === 'number' ? count : '';
}

type OptionInputType = 'checkbox' | 'radio';

/** Focuses the search input the first time it shows while auto-focus is wanted, and re-arms once it is not. */
function focusSearchOnce(
    autoFocusSearch: boolean,
    showSearch: boolean,
    didAutoFocusSearch: RefObject<boolean>,
    searchInput: HTMLInputElement | null,
) {
    if (!autoFocusSearch) {
        didAutoFocusSearch.current = false;
        return;
    }
    if (!showSearch || !searchInput) return;
    if (didAutoFocusSearch.current) return;
    searchInput.focus();
    didAutoFocusSearch.current = true;
}

/** The options whose label contains the normalized search text, or every option while not searching. */
function filterOptions(options: FilterOption[], showSearch: boolean, normalized: string): FilterOption[] {
    if (!showSearch || normalized.length === 0) return options;
    return options.filter((option) => option.label.toLowerCase().includes(normalized));
}

/** Whether the search shows: always when searchable, and when auto-detecting only once the options overflow. */
function shouldShowSearch(searchable: boolean | undefined, overflows: boolean): boolean {
    return searchable === true || (searchable === undefined && overflows);
}

/** The search input's accessible name: the explicit label, the configured message, the placeholder, then 'Search'. */
function resolveSearchAriaLabel(
    searchAriaLabel: string | undefined,
    messages: ReturnType<typeof useCratisComponentsConfig>['messages'],
    searchPlaceholder: string,
): string {
    return (searchAriaLabel ?? messages?.filter?.searchAriaLabel ?? searchPlaceholder) || (messages?.filter?.searchFallback ?? 'Search');
}

/** What every real option row in one list shares. */
interface OptionRowSettings {
    selected: Set<string>;
    inputType: OptionInputType;
    groupName: string;
    onToggle: (optionKey: string) => void;
}

function renderOptionRow(option: FilterOption, { selected, inputType, groupName, onToggle }: OptionRowSettings) {
    const checked = selected.has(option.key);
    return (
        <li key={option.key} data-selected={checked || undefined}>
            <label data-selected={checked || undefined}>
                <input
                    type={inputType}
                    data-selected={checked || undefined}
                    name={groupName}
                    checked={checked}
                    onChange={() => onToggle(option.key)}
                />
                <span>{option.label}</span>
                <span className='pv-option-count'>
                    {renderOptionCount(option.count)}
                </span>
            </label>
        </li>
    );
}

// An off-screen clone of every option, in the same markup as the real rows,
// so its height matches theirs exactly. Measuring this rather than the real list
// means a search that filters the visible rows down never shrinks the measured
// height and un-decides that the list needed a search box in the first place - see
// useOptionListOverflow. Absolutely positioned (see FilterPanel.css), so its place
// in the DOM does not affect layout.
function renderMirror(options: FilterOption[], inputType: OptionInputType, mirrorRef: RefObject<HTMLUListElement | null>) {
    return (
        <ul className='pv-option-list-mirror' ref={mirrorRef} aria-hidden='true'>
            {options.map((option) => (
                <li key={option.key}>
                    <label>
                        <input type={inputType} disabled tabIndex={-1} />
                        {/*
                          The mirror exists purely to measure height, so its rows must occupy
                          the same space a real row with this label would - but as plain text
                          nodes, that same content is indistinguishable from the real (possibly
                          filtered-out) row to text-content queries like Testing Library's
                          `getByText`, defeating the point of filtering. CSS generated content
                          renders identically for layout purposes without ever becoming a DOM
                          text node, so it can't be found that way.
                        */}
                        <span className='pv-option-mirror-label' data-label={option.label} />
                        <span className='pv-option-count pv-option-mirror-label' data-label={renderOptionCount(option.count)} />
                    </label>
                </li>
            ))}
        </ul>
    );
}

const checkboxListFilterDescriptor = describeComponent<CheckboxListFilterProps>('CheckboxListFilter', [
    { name: 'multi', label: 'Multiple selection', type: 'boolean', description: 'Allow selecting more than one option (checkboxes instead of radio buttons).', defaultValue: false },
    { name: 'searchable', label: 'Searchable', type: 'boolean', description: 'Always show the search box when on, never when off; shown only when the list overflows if unset.' },
    { name: 'searchPlaceholder', label: 'Search placeholder', type: 'string', defaultValue: 'Search…' },
    { name: 'searchAriaLabel', label: 'Search accessible name', type: 'string' },
    { name: 'autoFocusSearch', label: 'Focus search', type: 'boolean', description: 'Focus the search when visible.', defaultValue: false },
    { name: 'emptyMessage', label: 'Empty message', type: 'string', description: 'Shown when there are no options at all.', defaultValue: 'Nothing to choose from.' },
    { name: 'noMatchesMessage', label: 'No matches message', type: 'string', description: 'Shown when a search matches nothing.', defaultValue: 'No matches.' },
]);

/**
 * A bounded, scrollable list of checkboxes or radio buttons for picking from a set of options.
 *
 * The list is capped at a fixed height so it cannot swallow whatever it sits in. When picking
 * from it would otherwise mean scrolling past more rows than fit in that box, a search input
 * appears, pinned to the top of the list so it stays reachable while the rows beneath it scroll.
 * A short list that already fits gets no search box at all - one is only ever shown because the
 * list needs it, not because the caller guessed it might.
 *
 * Used by {@link FilterPanel} to render its string/option filter groups, and equally usable
 * standalone wherever an application needs a checkbox/radio picker with the same behaviour.
 *
 * ```tsx
 * <CheckboxListFilter
 *   options={repositories}
 *   selected={selectedRepositoryKeys}
 *   multi
 *   onToggle={(key) => toggleRepository(key)}
 * />
 * ```
 *
 * @param props - {@link CheckboxListFilterProps}.
 */
export function CheckboxListFilter(incoming: CheckboxListFilterProps) {
    const [presented, marker] = useComponentPresentation(checkboxListFilterDescriptor, incoming, incoming.name);
    const {
        options,
        selected,
        multi = false,
        onToggle,
        searchable,
        searchPlaceholder,
        searchAriaLabel,
        autoFocusSearch = false,
        emptyMessage,
        noMatchesMessage,
        name,
    } = presented;
    const { messages } = useCratisComponentsConfig();
    const resolvedPlaceholder = searchPlaceholder ?? messages?.filter?.searchPlaceholder ?? 'Search…';
    const [search, setSearch] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);
    const mirrorRef = useRef<HTMLUListElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const didAutoFocusSearch = useRef(false);
    const generatedName = useId();
    const groupName = name ?? generatedName;

    const autoDetect = searchable === undefined;
    const hasOptions = options.length > 0;
    const overflows = useOptionListOverflow(containerRef, mirrorRef, autoDetect && hasOptions);
    const showSearch = shouldShowSearch(searchable, overflows);

    useEffect(() => {
        focusSearchOnce(autoFocusSearch, showSearch, didAutoFocusSearch, searchInputRef.current);
    }, [autoFocusSearch, showSearch, hasOptions]);

    const normalized = search.trim().toLowerCase();
    const visibleOptions = useMemo(
        () => filterOptions(options, showSearch, normalized),
        [options, showSearch, normalized],
    );
    const inputType: OptionInputType = multi ? 'checkbox' : 'radio';
    const rowSettings: OptionRowSettings = { selected, inputType, groupName, onToggle };

    if (!hasOptions) {
        return <p className='pv-option-list-empty' {...marker}>{emptyMessage ?? messages?.filter?.empty ?? 'Nothing to choose from.'}</p>;
    }

    return (
        <div className='pv-option-list' ref={containerRef} {...marker}>
            {showSearch && (
                <div className='pv-filter-group-search pv-option-list-search'>
                    <input
                        ref={searchInputRef}
                        type='search'
                        placeholder={resolvedPlaceholder}
                        aria-label={resolveSearchAriaLabel(searchAriaLabel, messages, resolvedPlaceholder)}
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>
            )}
            <ul className='pv-option-list-options'>
                {visibleOptions.map((option) => renderOptionRow(option, rowSettings))}
                {visibleOptions.length === 0 && (
                    <li className='pv-option-list-empty'>
                        <span>{noMatchesMessage ?? messages?.filter?.noMatches ?? 'No matches.'}</span>
                    </li>
                )}
            </ul>
            {autoDetect && renderMirror(options, inputType, mirrorRef)}
        </div>
    );
}
