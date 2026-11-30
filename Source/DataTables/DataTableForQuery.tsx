// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { DataTableParts } from './DataTableCore';
import type { DataTableMobileLayoutProps } from './DataTableMobileLayoutProps';
import type { Constructor } from '@cratis/fundamentals';
import { type IQueryFor, Paging } from '@cratis/arc/queries';
import { useQueryWithPaging } from '@cratis/arc.react/queries';
import { type ReactNode, useMemo } from 'react';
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
import { hasRequiredArguments } from './hasRequiredArguments';
import { DataTableStatus } from './DataTableStatus';
import { useReconciledQuerySelection } from './useReconciledQuerySelection';
import { useLastPageFallback } from './useLastPageFallback';

/**
 * Props for {@link DataTableForQuery}.
 *
 * @typeParam TQuery - The query class implementing `IQueryFor`.
 * @typeParam TDataType - The row type returned by the query.
 * @typeParam TArguments - The query's argument object type, or `object` if it takes none.
 */
export interface DataTableForQueryProps<
    TQuery extends IQueryFor<TDataType, TArguments> | IQueryFor<TDataType[], TArguments>,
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
     * Optional Arguments to pass to the query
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

const queryIdentities = new WeakMap<object, number>();
let lastQueryIdentity = 0;

/** A stable, distinct identity for each query constructor, usable as a React key. */
const queryIdentity = (query: object): number => {
    let identity = queryIdentities.get(query);
    if (identity === undefined) {
        identity = ++lastQueryIdentity;
        queryIdentities.set(query, identity);
    }
    return identity;
};

/**
 * A paged data table bound to a snapshot Cratis Arc query
 * (`IQueryFor<TDataType, TArguments>`). Subscribes via
 * `useQueryWithPaging` from `@cratis/arc.react/queries`, renders the result
 * page through the semantic Cratis-owned {@link DataTableCore}, and shows a
 * {@link TablePaginator} when the result set exceeds one page.
 *
 * ## What `TQuery` is
 *
 * `TQuery` is the auto-generated TypeScript class produced by the Arc proxy
 * generator from a C# read model's static query method. `dotnet build`
 * writes a `.ts` file per query with the right return type and a `use()`
 * hook; importing the class is all the connection-to-the-backend you need.
 *
 * ## Children
 *
 * Children are Cratis `<Column>` elements describing the visible columns —
 * `field`, `header`, custom `body` templates, and `sortable`.
 *
 * ```tsx
 * import { DataTableForQuery, Column } from '@cratis/components/DataTables';
 * import { AllAuthors } from './AllAuthors';     // proxy from C#
 *
 * <DataTableForQuery query={AllAuthors} emptyMessage="No authors">
 *     <Column field="name"  header="Name" sortable />
 *     <Column field="email" header="Email" />
 * </DataTableForQuery>
 * ```
 *
 * Use {@link DataTableForObservableQuery} for queries that should update in
 * real time as the underlying read model changes server-side. Use
 * {@link DataPage} for a higher-level layout that combines this table with
 * an action menubar, selection, and a details pane.
 *
 * ## Styling
 *
 * Forward `pt` / `ptOptions` / `unstyled` / `className` to the underlying
 * DataTable. See [pass-through cheat sheet](../../Documentation/Styling/pass-through.md).
 *
 * @typeParam TQuery - The query class (proxy generated from C# `IQueryFor`).
 * @typeParam TDataType - The row type returned by the query.
 * @typeParam TArguments - The query's argument object type.
 * @param props - {@link DataTableForQueryProps}.
 */
export const DataTableForQuery = <
    TQuery extends IQueryFor<TDataType, TArguments> | IQueryFor<TDataType[], TArguments>,
    TDataType extends object,
    TArguments extends object,
>(
    props: DataTableForQueryProps<TQuery, TDataType, TArguments>,
) => (
    // Arc keys its result by query identity but does not restart its execution when the constructor
    // changes, so a replaced query could keep showing the previous query's response or never start.
    // A new query is therefore a new binding: remounting retires the old execution and starts afresh.
    <BoundDataTableForQuery key={queryIdentity(props.query)} {...props} />
);

const BoundDataTableForQuery = <
    TQuery extends IQueryFor<TDataType, TArguments> | IQueryFor<TDataType[], TArguments>,
    TDataType extends object,
    TArguments extends object,
>(
    props: DataTableForQueryProps<TQuery, TDataType, TArguments>,
) => {
    const server = useServerQuery(
        props.serverQuery,
        props.queryArguments,
        props.defaultFilters,
        props.onGlobalFilterChange,
    );
    const [result, , setSorting, setPage] = useQueryWithPaging(
        props.query,
        paging,
        server.queryArguments,
    );
    const totalItems = result.paging.totalItems;
    const pageCount = result.paging.totalPages;

    // SAFETY: Arc collection queries are row-typed while their runtime data is the current row array.
    const rows = result.data as unknown as TDataType[];
    const requiredArguments = useMemo(() => new props.query().requiredRequestParameters, [props.query]);
    // Arc settles a snapshot query it did not send, because a required argument is missing, as
    // unsuccessful. That is a table waiting for its arguments, not a failed query.
    const isWaitingForArguments = !hasRequiredArguments(requiredArguments, server.queryArguments);
    const resolvedStatus = resolveDataTableStatus(isWaitingForArguments ? { ...result, isSuccess: true } : result);
    // A page past the last one is corrected to the last page; until then the table is loading, not empty.
    const isCorrectingPage = useLastPageFallback(result, setPage);
    const status = isCorrectingPage ? DataTableStatus.Loading : resolvedStatus;
    useReconciledQuerySelection(
        rows, props.selection, props.dataKey,
        status === DataTableStatus.Ready && !isWaitingForArguments,
        props.onSelectionChange,
    );

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                border: '1px solid var(--cratis-surface-border)',
                borderRadius: 'var(--cratis-border-radius)',
                overflow: 'hidden',
            }}
        >
            {/* The scroll container must be `DataTableCore`'s own bounded container rather than
                this wrapper. `.cratis-datatable__container` sets `overflow-x: auto`, and CSS
                computes the matching `overflow-y: visible` to `auto`, so that element is always
                the nearest scrolling ancestor for the `position: sticky` header cells. Scrolling
                out here would leave the header sticking to a container that never scrolls, so the
                header would not freeze. */}
            <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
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

            {totalItems > 0 && pageCount > 1 && (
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
