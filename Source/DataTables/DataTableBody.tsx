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

interface MessageRowOptions {
    /** The part name; also the BEM element prefix of the row and cell. */
    part: 'failure' | 'loading' | 'empty';
    rowAttributes: DataTableParts['failureRow'];
    cellAttributes: DataTableParts['failureCell'];
    columnCount: number;
    content: ReactNode;
    /** Extra attributes for the row, rendered after the part attribute. */
    rowExtras?: Record<string, string>;
    /** The element's key, when the row replaces another message row. */
    key?: string;
}

const renderMessageRow = ({ part, rowAttributes, cellAttributes, columnCount, content, rowExtras, key }: MessageRowOptions) => (
    <tr
        key={key}
        {...messageProps(`cratis-datatable__${part}-row`, rowAttributes)}
        data-cratis-part={`${part}-row`}
        {...rowExtras}
    >
        <td
            {...messageCellProps(`cratis-datatable__${part}-cell`, cellAttributes, columnCount)}
            data-cratis-part={`${part}-cell`}
        >
            {content}
        </td>
    </tr>
);

const renderFailureRow = (
    status: DataTableStatus,
    pt: DataTableParts,
    columnCount: number,
    messages: DataTableMessages,
) => renderMessageRow({
    part: 'failure',
    rowAttributes: pt.failureRow,
    cellAttributes: pt.failureCell,
    columnCount,
    content: <div role='alert'>{failureMessage(status, messages)}</div>,
    rowExtras: { 'data-reason': status },
    key: status,
});

const renderLoadingRow = (status: DataTableStatus, pt: DataTableParts, columnCount: number, messages: DataTableMessages) =>
    renderMessageRow({
        part: 'loading',
        rowAttributes: pt.loadingRow,
        cellAttributes: pt.loadingCell,
        columnCount,
        content: <div role='status'>{messages.resolvedLoadingMessage}</div>,
        key: status,
    });

const renderEmptyRow = (pt: DataTableParts, columnCount: number, content: ReactNode) =>
    renderMessageRow({
        part: 'empty',
        rowAttributes: pt.emptyRow,
        cellAttributes: pt.emptyCell,
        columnCount,
        content,
    });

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
