// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server';
import { DataTableBody, type DataTableBodyProps } from '../DataTableBody';
import type { DataTableMessages } from '../DataTableMessages';
import { DataTableStatus } from '../DataTableStatus';

const messages: DataTableMessages = {
    resolvedSortAscending: 'Ascending',
    resolvedSortDescending: 'Descending',
    resolvedSelectionAriaLabel: 'Select row',
    resolvedSelectAllAriaLabel: 'Select all rows',
    resolvedGlobalSearchPlaceholder: 'Search',
    resolvedGlobalSearchAriaLabel: 'Search rows',
    resolvedLoadingMessage: 'Loading rows',
    resolvedFailureMessage: 'Could not load rows',
    resolvedUnauthorizedMessage: 'Not allowed to see rows',
    resolvedFilteredEmptyMessage: 'No rows match',
};

const renderBody = (props: Partial<DataTableBodyProps>) => {
    const markup = renderToStaticMarkup(
        <table>
            <DataTableBody
                status={DataTableStatus.Ready}
                hasLoadedRows
                rowCount={2}
                columnCount={3}
                messages={messages}
                emptyMessage='Nothing here yet'
                renderRows={() => <tr data-row='data'><td>Row</td></tr>}
                {...props}
            />
        </table>,
    );
    const document = new DOMParser().parseFromString(markup, 'text/html');
    return document.querySelector('tbody')!;
};

const describeRow = (body: HTMLTableSectionElement) => {
    const rows = Array.from(body.children);
    const cell = rows[0]?.firstElementChild;
    return {
        rowCount: rows.length,
        rowPart: rows[0]?.getAttribute('data-cratis-part') ?? rows[0]?.getAttribute('data-row'),
        reason: rows[0]?.getAttribute('data-reason') ?? null,
        cellPart: cell?.getAttribute('data-cratis-part') ?? null,
        colSpan: cell?.getAttribute('colspan') ?? null,
        role: cell?.querySelector('[role]')?.getAttribute('role') ?? null,
        text: body.textContent,
    };
};

describe.each([
    ['failed', { status: DataTableStatus.Failed }, { rowPart: 'failure-row', reason: 'failed', cellPart: 'failure-cell', colSpan: '3', role: 'alert', text: 'Could not load rows' }],
    ['unauthorized', { status: DataTableStatus.Unauthorized }, { rowPart: 'failure-row', reason: 'unauthorized', cellPart: 'failure-cell', colSpan: '3', role: 'alert', text: 'Not allowed to see rows' }],
    ['failed with no rows loaded', { status: DataTableStatus.Failed, hasLoadedRows: false, rowCount: 0 }, { rowPart: 'failure-row', reason: 'failed', cellPart: 'failure-cell', colSpan: '3', role: 'alert', text: 'Could not load rows' }],
    ['loading before any rows', { status: DataTableStatus.Loading, hasLoadedRows: false, rowCount: 0 }, { rowPart: 'loading-row', reason: null, cellPart: 'loading-cell', colSpan: '3', role: 'status', text: 'Loading rows' }],
    ['loading with rows already loaded', { status: DataTableStatus.Loading, hasLoadedRows: true }, { rowPart: 'data', reason: null, cellPart: null, colSpan: null, role: null, text: 'Row' }],
    ['loading with loaded rows all filtered away', { status: DataTableStatus.Loading, hasLoadedRows: true, rowCount: 0, isFiltered: true }, { rowPart: 'empty-row', reason: null, cellPart: 'empty-cell', colSpan: '3', role: null, text: 'No rows match' }],
    ['ready without rows', { rowCount: 0 }, { rowPart: 'empty-row', reason: null, cellPart: 'empty-cell', colSpan: '3', role: null, text: 'Nothing here yet' }],
    ['ready without rows after filtering', { rowCount: 0, isFiltered: true }, { rowPart: 'empty-row', reason: null, cellPart: 'empty-cell', colSpan: '3', role: null, text: 'No rows match' }],
    ['ready without rows or columns', { rowCount: 0, columnCount: 0 }, { rowPart: 'empty-row', reason: null, cellPart: 'empty-cell', colSpan: '1', role: null, text: 'Nothing here yet' }],
    ['failed without columns', { status: DataTableStatus.Failed, columnCount: 0 }, { rowPart: 'failure-row', reason: 'failed', cellPart: 'failure-cell', colSpan: '1', role: 'alert', text: 'Could not load rows' }],
    ['ready with rows', {}, { rowPart: 'data', reason: null, cellPart: null, colSpan: null, role: null, text: 'Row' }],
] as const)('when rendering a data table body that is %s', (_state, props: Partial<DataTableBodyProps>, expected) => {
    it('should render one row of the expected kind', () => {
        const body = renderBody(props);

        describeRow(body).should.deep.equal({ rowCount: 1, ...expected });
    });
});

describe('when rendering a data table body with parts', () => {
    const parts = {
        body: { className: 'body-part', id: 'body-id' },
        failureRow: { className: 'failure-row-part' },
        failureCell: { className: 'failure-cell-part', title: 'Failure cell' },
        loadingRow: { className: 'loading-row-part' },
        loadingCell: { className: 'loading-cell-part', title: 'Loading cell' },
        emptyRow: { className: 'empty-row-part' },
        emptyCell: { className: 'empty-cell-part', title: 'Empty cell' },
    };

    it('should merge the body part', () => {
        const body = renderBody({ parts });

        body.classList.contains('body-part').should.equal(true);
        body.id.should.equal('body-id');
        body.getAttribute('data-cratis-part')!.should.equal('body');
    });

    it.each([
        ['failure', { status: DataTableStatus.Failed }, 'failure-row-part', 'failure-cell-part', 'Failure cell'],
        ['loading', { status: DataTableStatus.Loading, hasLoadedRows: false }, 'loading-row-part', 'loading-cell-part', 'Loading cell'],
        ['empty', { rowCount: 0 }, 'empty-row-part', 'empty-cell-part', 'Empty cell'],
    ] as const)('should merge the %s row and cell parts', (_kind, props, rowClass, cellClass, cellTitle) => {
        const row = renderBody({ parts, ...props }).firstElementChild!;
        const cell = row.firstElementChild as HTMLTableCellElement;

        row.classList.contains(rowClass).should.equal(true);
        cell.classList.contains(cellClass).should.equal(true);
        cell.title.should.equal(cellTitle);
    });
});

describe('when a data table body has rows to render', () => {
    it('should only ask for the rows when there are rows to show', () => {
        let calls = 0;
        const renderRows = () => {
            calls++;
            return null;
        };

        renderBody({ rowCount: 0, renderRows });
        renderBody({ status: DataTableStatus.Failed, renderRows });
        renderBody({ status: DataTableStatus.Loading, hasLoadedRows: false, renderRows });
        calls.should.equal(0);

        renderBody({ renderRows });
        calls.should.equal(1);
    });
});
