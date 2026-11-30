// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryFor, QueryInstanceCache, QueryResult } from '@cratis/arc/queries';
import { QueryInstanceCacheContext } from '@cratis/arc.react/queries';
import { Column } from '../../Column';
import { DataTableForQuery } from '../../DataTableForQuery';

export interface Row { id: string; name: string }
export interface Arguments { scope: string }

const deliveries = new Map<string, (result: QueryResult<Row[]>) => void>();
const requestKey = (route: string, page: number, args?: Arguments) =>
    `${route}#${page}#${JSON.stringify(args)}`;

/** A snapshot query whose request is held until the spec delivers its response. */
const queryOn = (route: string, typeName: string) => {
    // Arc keys its cache by the constructor name, so each query needs its own.
    const query = class extends QueryFor<Row[], Arguments> {
        readonly route = route;
        readonly defaultValue: Row[] = [];
        readonly parameterDescriptors = [];
        get requiredRequestParameters() { return ['scope']; }
        constructor() { super(Object, true); }
        override perform(args?: Arguments): Promise<QueryResult<Row[]>> {
            return new Promise(resolve => {
                deliveries.set(requestKey(route, this.paging.page, args), resolve);
            });
        }
    };
    Object.defineProperty(query, 'name', { value: typeName });
    return query;
};

export const FirstQuery = queryOn('/api/sample/first-rows', 'FirstRows');
export const SecondQuery = queryOn('/api/sample/second-rows', 'SecondRows');

export const resultOf = (names: string[], page: number, totalItems: number) => new QueryResult<Row[]>({
    data: names.map(name => ({ id: name, name })), isSuccess: true, isReady: true,
    isAuthorized: true, isValid: true, hasExceptions: false,
    validationResults: [], exceptionMessages: [], exceptionStackTrace: '',
    paging: { page, size: 20, totalItems, totalPages: Math.ceil(totalItems / 20) },
}, Object, true);

export class a_paged_table {
    readonly cache = new QueryInstanceCache();
    readonly container = document.createElement('div');
    readonly root: Root;

    constructor() {
        deliveries.clear();
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        document.body.append(this.container);
        this.root = createRoot(this.container);
    }

    async render(query: typeof FirstQuery, args: Arguments) {
        await act(async () => {
            this.root.render(
                <QueryInstanceCacheContext value={this.cache}>
                    <DataTableForQuery<InstanceType<typeof FirstQuery>, Row, Arguments> query={query} queryArguments={args}
                        emptyMessage='No rows' loadingMessage='Loading rows'>
                        <Column<Row> field='name' header='Name' />
                    </DataTableForQuery>
                </QueryInstanceCacheContext>,
            );
        });
    }

    wasRequested(query: typeof FirstQuery, page: number, args: Arguments) {
        return deliveries.has(requestKey(new query().route, page, args));
    }

    async deliver(query: typeof FirstQuery, page: number, args: Arguments, result: QueryResult<Row[]>) {
        const delivery = deliveries.get(requestKey(new query().route, page, args));
        if (!delivery) throw new Error(`No request for page ${page}`);
        await act(async () => { delivery(result); });
    }

    async goToNextPage() {
        const next = this.container.querySelector<HTMLButtonElement>('button[aria-label="Next page"]');
        if (!next) throw new Error('No next page button');
        await act(async () => { next.click(); });
    }

    get text() { return this.container.textContent ?? ''; }

    async dispose() {
        await act(async () => { this.root.unmount(); });
        this.cache.dispose();
        this.container.remove();
    }
}
