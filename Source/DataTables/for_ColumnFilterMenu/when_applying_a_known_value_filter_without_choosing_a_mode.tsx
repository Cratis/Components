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

const rows = [
    { id: 1, role: 'Open', roleCode: 'open', status: true },
    { id: 2, role: 'Reopened', roleCode: 'reopened', status: true },
];

describe.each<[string, DataTableFilterMeta | undefined]>([
    ['with no saved constraint', undefined],
    ['over a saved free-text constraint', { roleCode: { value: 'open', matchMode: DataTableFilterMatchMode.Contains } }],
    ['over a saved equality constraint', { roleCode: { value: 'open', matchMode: DataTableFilterMatchMode.Equals } }],
])('when choosing a value in a known-value filter %s without choosing a mode', (_, defaultFilters) => {
    let table: FilterableTableInTheDom;
    let applied: DataTableFilterConstraint | undefined;

    beforeEach(async () => {
        onFilter.mockClear();
        table = await renderFilterableTable({
            rows,
            onFilter,
            defaultFilters,
            column: { field: 'role', filterField: 'roleCode', header: 'Role', filter: true, dataType: 'text', showFilterMatchModes: true, filterOptions },
        });
        const menu = await openFilterMenu(table);
        const choose = (select: HTMLSelectElement) => [...select.options].find(option => option.textContent?.trim() === 'Open');
        const valueSelect = [...menu.querySelectorAll('select')].find(select => choose(select))!;
        await act(async () => {
            valueSelect.value = choose(valueSelect)!.value;
            valueSelect.dispatchEvent(new Event('change', { bubbles: true }));
        });
        const apply = [...menu.querySelectorAll('button')].find(button => button.textContent === 'Apply')!;
        await act(async () => apply.click());
        applied = onFilter.mock.calls.at(-1)![0].roleCode as DataTableFilterConstraint;
    });

    afterEach(async () => {
        await unmountFilterableTable(table);
    });

    it('should apply an exact match rather than a substring match', () => {
        expect(applied?.value).to.equal('open');
        expect(applied?.matchMode).to.equal(DataTableFilterMatchMode.Equals);
    });

    it('should leave out a row whose value only contains the chosen one', () => {
        const shown = [...table.container.querySelectorAll('[data-cratis-part="row"]')].map(row => row.textContent?.trim());
        expect(shown).to.deep.equal(['Open']);
    });
});
