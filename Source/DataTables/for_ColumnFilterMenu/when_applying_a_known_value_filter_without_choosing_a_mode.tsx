// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { expect } from 'chai';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import {
    DataTableFilterMatchMode,
    type DataTableFilterConstraint,
    type DataTableFilterMeta,
} from '../DataTableFilterMeta';
import {
    type FilterableTableInTheDom,
    openFilterMenu,
    renderFilterableTable,
    unmountFilterableTable,
} from './given/a_filterable_table';

const onFilter = vi.fn<(filters: DataTableFilterMeta) => void>();

const filterOptions = [
    { label: 'Open', value: 'open' },
    { label: 'Reopened', value: 'reopened' },
];

describe.each<[string, DataTableFilterMeta | undefined]>([
    ['with no saved constraint', undefined],
    ['over a saved free-text constraint', { role: { value: 'open', matchMode: DataTableFilterMatchMode.Contains } }],
    ['over a saved equality constraint', { role: { value: 'open', matchMode: DataTableFilterMatchMode.Equals } }],
])('when applying a known-value filter %s without choosing a mode', (_, defaultFilters) => {
    let table: FilterableTableInTheDom;
    let applied: DataTableFilterConstraint | undefined;

    beforeEach(async () => {
        onFilter.mockClear();
        table = await renderFilterableTable({
            onFilter,
            defaultFilters,
            column: { field: 'role', header: 'Role', filter: true, dataType: 'text', showFilterMatchModes: true, filterOptions },
        });
        const menu = await openFilterMenu(table);
        const apply = [...menu.querySelectorAll('button')].find(button => button.textContent === 'Apply')!;
        await act(async () => apply.click());
        applied = onFilter.mock.calls.at(-1)![0].role as DataTableFilterConstraint;
    });

    afterEach(async () => {
        await unmountFilterableTable(table);
    });

    it('should apply an exact match rather than a substring match', () => {
        expect(applied?.matchMode).to.equal(DataTableFilterMatchMode.Equals);
    });
});
