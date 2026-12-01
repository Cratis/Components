// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { defaultIconPickerLabels } from '../../defaultIconPickerLabels';
import type { IconPickerBrowser } from '../../IconPickerBrowser';
import type { IconPickerEntry } from '../../IconPickerEntry';
import type { IconPickerLabels } from '../../IconPickerLabels';
import { IconPickerResults, type IconPickerResultsProps } from '../../IconPickerResults';

/** The results mounted into a real document. */
export interface ResultsInTheDom {
    /** The element the results are rendered into. */
    container: HTMLDivElement;

    /** The React root rendering them. */
    root: Root;

    /** Every status part, in order. */
    states: () => HTMLElement[];

    /** Every category group part, in order. */
    groups: () => HTMLElement[];

    /** Every grid part, in order. */
    grids: () => HTMLElement[];
}

/** The labels the results are given. */
export const labels: Required<IconPickerLabels> = {
    ...defaultIconPickerLabels,
    title: 'Every icon',
    uncategorized: 'Unsorted',
    loading: 'Still loading',
    empty: 'Nothing here',
    error: 'Loading failed',
    clearFilters: 'Start over',
    noResults: query => `Nothing for [${query}]`,
    showAll: count => `All ${count}`,
};

/**
 * Creates icon entries.
 * @param prefix What each entry key starts with.
 * @param count How many entries to create.
 * @returns The entries.
 */
export const entries = (prefix: string, count: number): IconPickerEntry[] =>
    Array.from({ length: count }, (_, index) => ({
        library: 'example-glyphs',
        key: `${prefix}-${index}`,
        name: `${prefix} ${index}`,
        categories: [prefix],
        renderPreview: () => createElement('svg'),
    }));

/** A browser that records the controls the results use. */
export interface RecordingBrowser extends IconPickerBrowser {
    /** How many times the search and filters were lifted. */
    resets: number;

    /** Every category the results filtered to, in order. */
    chosenCategories: (string | undefined)[];
}

/**
 * Creates a browser showing nothing.
 * @param extra The fields that differ.
 * @returns The browser.
 */
export const aBrowser = (extra: Partial<IconPickerBrowser> = {}): RecordingBrowser => {
    const browser: RecordingBrowser = {
        query: '',
        setQuery: () => undefined,
        category: undefined,
        setCategory: category => browser.chosenCategories.push(category),
        library: undefined,
        setLibrary: () => undefined,
        reset: () => browser.resets++,
        isFiltered: false,
        categories: [],
        matchCount: 0,
        matches: [],
        groups: [],
        isGrouped: true,
        resets: 0,
        chosenCategories: [],
        ...extra,
    };
    return browser;
};

/**
 * Renders the results.
 * @param props The props that differ from a ready catalog of ten icons with groups of three.
 * @returns The mounted results.
 */
export const renderResults = async (props: Partial<IconPickerResultsProps> & { browser: IconPickerBrowser }): Promise<ResultsInTheDom> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
        root.render(
            createElement(IconPickerResults, {
                totalCount: 10,
                status: 'ready',
                labels,
                compactGroupSize: 3,
                grid: {
                    selectedIdentity: undefined,
                    isAllowed: () => true,
                    providerName: () => undefined,
                    deprecatedLabel: 'Retired',
                    notAllowedLabel: 'Refused',
                    onChoose: () => undefined,
                },
                ...props,
            }),
        );
    });

    const all = (part: string) => Array.from(container.querySelectorAll<HTMLElement>(`[data-cratis-part="${part}"]`));
    return {
        container,
        root,
        states: () => all('status'),
        groups: () => all('group'),
        grids: () => all('grid'),
    };
};

/**
 * Counts the tiles in a grid.
 * @param grid The grid.
 * @returns How many tiles it lists.
 */
export const tilesIn = (grid: HTMLElement) => grid.querySelectorAll('[data-cratis-part="tile"]').length;

/**
 * Clicks an element.
 * @param element The element to click.
 */
export const click = async (element: Element) => {
    await act(async () => (element as HTMLElement).click());
};

/**
 * Unmounts results rendered with {@link renderResults}.
 * @param rendered The mounted results.
 */
export const unmount = async (rendered: ResultsInTheDom) => {
    await act(async () => rendered.root.unmount());
    rendered.container.remove();
};
