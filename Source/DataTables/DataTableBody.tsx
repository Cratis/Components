// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ReactNode } from 'react';
import { classNames } from '../ClassNames/classNames';
import type { DataTableMessages } from './DataTableMessages';
import type { DataTableParts } from './DataTableParts';
import { DataTableStatus } from './DataTableStatus';

/** Props for {@link DataTableBody}. */
export interface DataTableBodyProps {
    status: DataTableStatus;
    /** Whether the table was given any rows, before filtering. */
    hasLoadedRows: boolean;
    /** How many rows are left to render after filtering. */
    rowCount: number;
    columnCount: number;
    /** The table's part attributes. */
    parts?: DataTableParts;
    messages: DataTableMessages;
    emptyMessage: ReactNode;
    /** Whether a search or filter is active, so an empty result is a filtered one. */
    isFiltered?: boolean;
    /** Renders the data rows; called only when there are rows to show. */
    renderRows: () => ReactNode;
}

const isFailureStatus = (status: DataTableStatus): boolean =>
    status === DataTableStatus.Failed || status === DataTableStatus.Unauthorized;

const failureMessage = (status: DataTableStatus, messages: DataTableMessages): ReactNode =>
    status === DataTableStatus.Failed
        ? messages.resolvedFailureMessage
        : messages.resolvedUnauthorizedMessage;

const cellClassName = (className: string, attributes?: { className?: string }) =>
    classNames(className, attributes?.className);

/** The host's attributes for a message row or cell, with the editor's class name in front of the host's. */
const messageProps = <TAttributes extends { className?: string }>(className: string, attributes: TAttributes | undefined) => ({
    ...attributes,
    className: cellClassName(className, attributes),
});

const messageCellProps = <TAttributes extends { className?: string }>(
    className: string,
    attributes: TAttributes | undefined,
    columnCount: number,
) => ({
    ...attributes,
    colSpan: Math.max(columnCount, 1),
    className: cellClassName(className, attributes),
});

const renderFailureRow = (
    status: DataTableStatus,
    pt: DataTableParts,
    columnCount: number,
    messages: DataTableMessages,
) => (
    <tr
        key={status}
        {...messageProps('cratis-datatable__failure-row', pt.failureRow)}
        data-cratis-part='failure-row'
        data-reason={status}
    >
        <td
            {...messageCellProps('cratis-datatable__failure-cell', pt.failureCell, columnCount)}
            data-cratis-part='failure-cell'
        >
            <div role='alert'>{failureMessage(status, messages)}</div>
        </td>
    </tr>
);

const renderLoadingRow = (status: DataTableStatus, pt: DataTableParts, columnCount: number, messages: DataTableMessages) => (
    <tr
        key={status}
        {...messageProps('cratis-datatable__loading-row', pt.loadingRow)}
        data-cratis-part='loading-row'
    >
        <td
            {...messageCellProps('cratis-datatable__loading-cell', pt.loadingCell, columnCount)}
            data-cratis-part='loading-cell'
        >
            <div role='status'>{messages.resolvedLoadingMessage}</div>
        </td>
    </tr>
);

const renderEmptyRow = (pt: DataTableParts, columnCount: number, content: ReactNode) => (
    <tr
        {...messageProps('cratis-datatable__empty-row', pt.emptyRow)}
        data-cratis-part='empty-row'
    >
        <td
            {...messageCellProps('cratis-datatable__empty-cell', pt.emptyCell, columnCount)}
            data-cratis-part='empty-cell'
        >
            {content}
        </td>
    </tr>
);

const renderBodyContent = ({
    status,
    hasLoadedRows,
    rowCount,
    columnCount,
    parts,
    messages,
    emptyMessage,
    isFiltered = false,
    renderRows,
}: DataTableBodyProps): ReactNode => {
    const pt = parts ?? {};
    if (isFailureStatus(status)) return renderFailureRow(status, pt, columnCount, messages);
    if (status === DataTableStatus.Loading && !hasLoadedRows) return renderLoadingRow(status, pt, columnCount, messages);
    if (rowCount === 0) return renderEmptyRow(pt, columnCount, isFiltered ? messages.resolvedFilteredEmptyMessage : emptyMessage);
    return renderRows();
};

/** The table body: a failure, loading or empty message row, or the data rows. */
export const DataTableBody = (props: DataTableBodyProps) => (
    <tbody
        {...props.parts?.body}
        className={classNames('cratis-datatable__body', props.parts?.body?.className)}
        data-cratis-part='body'
    >
        {renderBodyContent(props)}
    </tbody>
);
