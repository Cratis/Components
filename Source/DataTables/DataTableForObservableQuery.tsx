// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { DataTableParts } from './DataTableCore';
import type { DataTableMobileLayoutProps } from './DataTableMobileLayoutProps';
import type { Constructor } from '@cratis/fundamentals';
import { type IObservableQueryFor, Paging } from '@cratis/arc/queries';
import { useObservableQueryWithPaging } from '@cratis/arc.react/queries';
import { type ReactNode, useState, useRef, useEffect } from 'react';
import { DataTableCore } from './DataTableCore';
import {
    TablePaginator,
    type TablePaginatorParts,
    type TablePaginatorProps,
} from './TablePaginator';
import type { DataTableFilterMeta } from './DataTableFilterMeta';
import type { DataTableSelectionChangeEvent } from './DataTableSelectionChangeEvent';
import { resolveDataTableStatus } from './resolveDataTableStatus';
import type { DataTableServerQuery } from './DataTableServerQuery';
import { useServerQuery } from './useServerQuery';
import { DataTableStatus } from './DataTableStatus';
import { useReconciledQuerySelection } from './useReconciledQuerySelection';
import { useLastPageFallback } from './useLastPageFallback';

/**
 * Props for {@link DataTableForObservableQuery}.
 *
 * @typeParam TQuery - The query class implementing `IObservableQueryFor`.
 * @typeParam TDataType - The row type returned by the query.
 * @typeParam TArguments - The query's argument object type.
 */
export interface DataTableForObservableQueryProps<
    TQuery extends
        | IObservableQueryFor<TDataType, TArguments>
        | IObservableQueryFor<TDataType[], TArguments>,
    TDataType extends object,
    TArguments extends object,
> extends DataTableMobileLayoutProps {
    /**
     * Children to render — `<Column>` elements describing the visible columns.
     */
    children?: ReactNode;

    /**
     * The type of query to use
     */
    query: Constructor<TQuery>;

    /**
     * Optional arguments to pass to the query
     */
    queryArguments?: TArguments;

    /**
     * The message to show when there is no data
     */
    emptyMessage: string;

    /**
     * The message to show instead of {@link emptyMessage} when a search or column filter is active
     * and no rows are shown. Defaults to a localizable message that says only the loaded page was
     * searched, or, with `serverQuery`, a neutral "No rows match the search.".
     */
    filteredEmptyMessage?: ReactNode;

    /** Notified of every change to the search text, as typed. */
    onGlobalFilterChange?: (globalFilter: string) => void;

    /** Message shown while loading without rows. */
    loadingMessage?: ReactNode;
    /** Message shown when the query fails. */
    failureMessage?: ReactNode;
    /** Message shown when access is denied. */
    unauthorizedMessage?: ReactNode;

    /**
     * The key to use for the data
     */
    dataKey?: string | undefined;

    /**
     * The current selection.
     */
    selection?: TDataType | undefined | null;

    /**
     * Callback for when the selection changes, including replacement or removal of its query row.
     * The supplied selection remains consumer-owned; without a callback it is left unchanged.
     */
    onSelectionChange?(event: DataTableSelectionChangeEvent<TDataType>): void;

    /**
     * The row selection mode. Defaults to `'single'`.
     */
    selectionMode?: 'single' | 'multiple';

    /**
     * The currently selected rows, for `selectionMode='multiple'`.
     */
    selectedItems?: TDataType[];

    /**
     * Callback for when a multiple selection changes, with the full selected set.
     */
    onSelectedItemsChange?(items: TDataType[]): void;

    /**
     * Fields to use for global filtering
     */
    globalFilterFields?: string[] | undefined;

    /** Placeholder for the loaded-page search input. */
    globalSearchPlaceholder?: string;

    /** Accessible name for the loaded-page search input. */
    globalSearchAriaLabel?: string;

    /**
     * Default filters to use
     */
    defaultFilters?: DataTableFilterMeta;

    /**
     * Returns an extra CSS class name for a row (or its card in the mobile card layout) from the row's data.
     */
    rowClassName?: (rowData: TDataType) => string;

    /**
     * @deprecated Filtering is always applied to the currently loaded page.
     * This compatibility prop no longer toggles behavior and does not change
     * server-reported pagination totals. Retained for source compatibility only.
     */
    clientFiltering?: boolean;

    /**
     * Opts into server mode: the query sorts, filters and searches the complete result before
     * paging, and the table renders the rows as returned. Leave undefined to sort, filter and search
     * the loaded page. See {@link DataTableServerQuery}.
     */
    serverQuery?: DataTableServerQuery<TArguments>;

    /**
     * Extra CSS class name forwarded to the underlying DataTable root.
     */
    className?: string;

    /** Cratis-owned per-part attributes applied to the underlying table. */
    pt?: DataTableParts;

    /**
     * @deprecated Cratis parts always merge. Remove this renderer-era option.
     */
    ptOptions?: object;

    /**
     * @deprecated Components always uses consumer-owned CSS. Customize through `pt` and CSS instead.
     */
    unstyled?: boolean;

    /** Shows numbered page buttons in the paginator. Defaults to false. */
    pageLinks?: TablePaginatorProps['pageLinks'];

    /** Extra CSS class name forwarded to the paginator. */
    paginatorClassName?: string;

    /** Cratis-owned attributes for paginator parts. */
    paginatorPt?: TablePaginatorParts;

    /**
     * @deprecated Cratis paginator parts always merge. Remove this renderer-era option.
     */
    paginatorPtOptions?: object;

    /** Accessible names for the paginator controls. Override any to localize. */
    paginatorAriaLabels?: TablePaginatorProps['ariaLabels'];
}

const paging = new Paging(0, 20);

/**
 * A paged data table bound to a real-time Cratis Arc observable query
 * (`IObservableQueryFor<TDataType, TArguments>`). Subscribes via
 * `useObservableQueryWithPaging`, so the table re-renders automatically as the
 * underlying read model changes server-side. Rows render through the semantic Cratis-owned
 * {@link DataTableCore} inside an internally-scrolling region that resizes to
 * fill its container.
 *
 * ## Children
 *
 * Children are Cratis `<Column>` elements describing the visible columns.
 *
 * ```tsx
 * import { DataTableForObservableQuery, Column } from '@cratis/components/DataTables';
 * import { AllTasks } from './AllTasks';     // observable proxy from C#
 *
 * <DataTableForObservableQuery query={AllTasks} emptyMessage="No tasks">
 *     <Column field="title" header="Title" sortable />
 *     <Column field="assignee" header="Assignee" />
 * </DataTableForObservableQuery>
 * ```
 *
 * Use {@link DataTableForQuery} for one-shot snapshot queries. Use
 * {@link DataPage} for a higher-level layout that combines this table with
 * an action menubar, selection, and a details pane.
 *
 * @typeParam TQuery - The query class (proxy generated from C# `IObservableQueryFor`).
 * @typeParam TDataType - The row type returned by the query.
 * @typeParam TArguments - The query's argument object type.
 * @param props - {@link DataTableForObservableQueryProps}.
 */
export const DataTableForObservableQuery = <
    TQuery extends
        | IObservableQueryFor<TDataType, TArguments>
        | IObservableQueryFor<TDataType[], TArguments>,
    TDataType extends object,
    TArguments extends object,
>(
    props: DataTableForObservableQueryProps<TQuery, TDataType, TArguments>,
) => {
    // Type arguments are supplied explicitly, and the constructor is erased on the way in
    // (Cratis/Components#135). Two separate defects in `@cratis/arc.react` make the plain call
    // fail to type-check:
    //
    // 1. `useObservableQueryWithPaging<TDataType, TQuery extends IObservableQueryFor<TDataType>, …>`
    //    gives `TDataType` no inference site — it appears only inside `TQuery`'s constraint — so it
    //    silently falls back to `unknown` and `result` comes back as `QueryResultWithState<unknown>`.
    // 2. `ObservableQuerySubscription<T>` carries a `private _connection`, which makes it nominally
    //    typed. `@cratis/arc.react` pins `@cratis/arc` to an exact version, so any consumer whose own
    //    `@cratis/arc` differs by even a patch gets a second nested copy — two declarations of that
    //    class, and TS2345 "types have separate declarations of a private property". Our peer range
    //    allows multiple Arc versions, so we cannot assume a consumer's tree is deduped.
    //
    // Erasing the constructor type sidesteps the nominal comparison, and naming `TDataType`
    // explicitly recovers the row type this component is generic over — strictly better than the
    // `unknown` the inference would otherwise produce. Remove both once Arc returns an interface
    // from `subscribe()` and makes `TDataType` inferable.
    const server = useServerQuery(
        props.serverQuery,
        props.queryArguments,
        props.defaultFilters,
        props.onGlobalFilterChange,
    );
    const [result, setSorting, setPage] = useObservableQueryWithPaging<
        TDataType,
        never,
        TArguments
    >(props.query as never, paging, server.queryArguments);
    const containerRef = useRef<HTMLDivElement>(null);
    const [tableHeight, setTableHeight] = useState<number>(600);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const totalItems = result.paging.totalItems;
    const pageCount = result.paging.totalPages;
    const showPaginator = totalItems > 0 && pageCount > 1;

    // SAFETY: Arc observable collection queries are row-typed while runtime data is the current row array.
    const rows = result.data as unknown as TDataType[];
    const resolvedStatus = resolveDataTableStatus(result);
    // A page past the last one is corrected to the last page; until then the table is loading, not empty.
    const isCorrectingPage = useLastPageFallback(result, setPage);
    const status = isCorrectingPage ? DataTableStatus.Loading : resolvedStatus;
    useReconciledQuerySelection(
        rows, props.selection, props.dataKey, status === DataTableStatus.Ready,
        props.onSelectionChange,
    );

    useEffect(() => {
        if (!containerRef.current) return;

        const resizeObserver = new ResizeObserver((entries) => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }

            timeoutRef.current = setTimeout(() => {
                for (const entry of entries) {
                    const containerHeight = entry.contentRect.height;
                    if (containerHeight > 0) {
                        const paginatorHeight = showPaginator ? 56 : 0;
                        const calculatedHeight = containerHeight - paginatorHeight - 2;
                        const newHeight = Math.max(calculatedHeight, 200);

                        setTableHeight((prevHeight) => {
                            if (Math.abs(newHeight - prevHeight) > 5) {
                                return newHeight;
                            }
                            return prevHeight;
                        });
                    }
                }
            }, 10);
        });

        resizeObserver.observe(containerRef.current);

        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
            resizeObserver.disconnect();
        };
    }, [showPaginator]);

    return (
        <div
            ref={containerRef}
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                border: '1px solid var(--cratis-surface-border)',
                borderRadius: 'var(--cratis-border-radius)',
                overflow: 'hidden',
            }}
        >
            <div style={{ height: `${tableHeight}px`, overflow: 'hidden' }}>
                <DataTableCore<TDataType>
                    data={rows}
                    mobileLayout={props.mobileLayout}
                    mobileBreakpoint={props.mobileBreakpoint}
                    dataKey={props.dataKey}
                    emptyMessage={props.emptyMessage}
                    filteredEmptyMessage={props.filteredEmptyMessage}
                    status={status}
                    loadingMessage={props.loadingMessage}
                    failureMessage={props.failureMessage}
                    unauthorizedMessage={props.unauthorizedMessage}
                    selectionMode={props.selectionMode ?? 'single'}
                    selection={props.selection}
                    onSelectionChange={props.onSelectionChange}
                    selectedItems={props.selectedItems}
                    onSelectedItemsChange={props.onSelectedItemsChange}
                    globalFilterFields={props.globalFilterFields}
                    globalSearchPlaceholder={props.globalSearchPlaceholder}
                    globalSearchAriaLabel={props.globalSearchAriaLabel}
                    defaultFilters={props.defaultFilters}
                    rowClassName={props.rowClassName}
                    onGlobalFilterChange={props.onGlobalFilterChange}
                    {...server.tableProps({ setSorting, setPage })}
                    scrollable
                    scrollHeight='100%'
                    className={props.className}
                    style={{ minWidth: '100%' }}
                    pt={props.pt}
                    ptOptions={props.ptOptions}
                    unstyled={props.unstyled}
                >
                    {props.children}
                </DataTableCore>
            </div>

            {showPaginator && (
                <div
                    style={{
                        borderTop: '1px solid var(--cratis-surface-border)',
                        flexShrink: 0,
                    }}
                >
                    <TablePaginator
                        page={result.paging.page}
                        pageCount={pageCount}
                        onPageChange={setPage}
                        totalItems={totalItems}
                        pageSize={paging.pageSize}
                        pageLinks={props.pageLinks}
                        className={props.paginatorClassName}
                        ariaLabels={props.paginatorAriaLabels}
                        pt={props.paginatorPt}
                        ptOptions={props.paginatorPtOptions}
                    />
                </div>
            )}
        </div>
    );
};
