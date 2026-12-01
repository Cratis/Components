// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { HTMLAttributes, ReactNode, TdHTMLAttributes } from 'react';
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

interface MessageCell {
    attributes?: TdHTMLAttributes<HTMLTableCellElement>;
    className: string;
    part: string;
}

const renderMessageCell = (
    { attributes, className, part }: MessageCell,
    columnCount: number,
    content: ReactNode,
) => (
    <td
        {...attributes}
        colSpan={Math.max(columnCount, 1)}
        className={classNames(className, attributes?.className)}
        data-cratis-part={part}
    >
        {content}
    </td>
);

const renderFailureRow = (
    status: DataTableStatus,
    pt: DataTableParts,
    columnCount: number,
    messages: DataTableMessages,
) => (
    <tr
        key={status}
        {...pt.failureRow}
        className={classNames('cratis-datatable__failure-row', pt.failureRow?.className)}
        data-cratis-part='failure-row'
        data-reason={status}
    >
        {renderMessageCell(
            { attributes: pt.failureCell, className: 'cratis-datatable__failure-cell', part: 'failure-cell' },
            columnCount,
            <div role='alert'>{failureMessage(status, messages)}</div>,
        )}
    </tr>
);

interface MessageRow {
    key?: DataTableStatus;
    attributes?: HTMLAttributes<HTMLTableRowElement>;
    className: string;
    part: string;
}

const renderMessageRow = (
    { key, attributes, className, part }: MessageRow,
    cell: MessageCell,
    columnCount: number,
    content: ReactNode,
) => (
    <tr
        key={key}
        {...attributes}
        className={classNames(className, attributes?.className)}
        data-cratis-part={part}
    >
        {renderMessageCell(cell, columnCount, content)}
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
    if (status === DataTableStatus.Loading && !hasLoadedRows) {
        return renderMessageRow(
            { key: status, attributes: pt.loadingRow, className: 'cratis-datatable__loading-row', part: 'loading-row' },
            { attributes: pt.loadingCell, className: 'cratis-datatable__loading-cell', part: 'loading-cell' },
            columnCount,
            <div role='status'>{messages.resolvedLoadingMessage}</div>,
        );
    }
    if (rowCount === 0) {
        return renderMessageRow(
            { attributes: pt.emptyRow, className: 'cratis-datatable__empty-row', part: 'empty-row' },
            { attributes: pt.emptyCell, className: 'cratis-datatable__empty-cell', part: 'empty-cell' },
            columnCount,
            isFiltered ? messages.resolvedFilteredEmptyMessage : emptyMessage,
        );
    }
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
