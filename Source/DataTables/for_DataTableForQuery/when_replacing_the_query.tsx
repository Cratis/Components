// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { QueryFor, type QueryResult } from '@cratis/arc/queries';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { Column } from '../Column';
import { DataTableForQuery } from '../DataTableForQuery';

interface Person { id: number; name: string; }

const authors: Person[] = [{ id: 1, name: 'Ada Author' }, { id: 2, name: 'Bo Author' }];
const editors: Person[] = [{ id: 3, name: 'Ada Editor' }, { id: 4, name: 'Bo Editor' }];

/** The pending responses of the two queries, so a spec decides when each one answers. */
const responses = {
    authors: [] as (() => void)[],
    editors: [] as (() => void)[],
};

const respondWith = (rows: Person[], pending: (() => void)[]) => new Promise<QueryResult<Person[]>>((resolve) => {
    pending.push(() => resolve({
        data: rows, isSuccess: true, isAuthorized: true, isValid: true, hasExceptions: false,
        validationResults: [], exceptionMessages: [], exceptionStackTrace: '',
        paging: { page: 0, size: 20, totalItems: rows.length, totalPages: 1 }, hasData: rows.length > 0,
    } as unknown as QueryResult<Person[]>));
});

abstract class PeopleQuery extends QueryFor<Person[], object> {
    readonly defaultValue: Person[] = [];
    readonly parameterDescriptors = [];
    get requiredRequestParameters(): string[] { return []; }
    constructor() { super(Object, true); }
}
class AllAuthors extends PeopleQuery {
    readonly route = '/api/authors';
    override perform() { return respondWith(authors, responses.authors); }
}
class AllEditors extends PeopleQuery {
    readonly route = '/api/editors';
    override perform() { return respondWith(editors, responses.editors); }
}

let container: HTMLDivElement;
let root: Root;

const render = async (query: typeof AllAuthors | typeof AllEditors) => {
    await act(async () => root.render(
        <CratisComponentsProvider>
            <DataTableForQuery<PeopleQuery, Person, object> query={query} dataKey='id' globalFilterFields={['name']} emptyMessage='Nobody'>
                <Column<Person> field='name' header='Name' sortable />
            </DataTableForQuery>
        </CratisComponentsProvider>,
    ));
};
const answer = async (pending: (() => void)[]) => {
    await act(async () => { pending.splice(0).forEach(respond => respond()); });
};
const searchBox = () => container.querySelector<HTMLInputElement>('input')!;
const search = async (text: string) => {
    await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(searchBox(), text);
        searchBox().dispatchEvent(new Event('input', { bubbles: true }));
    });
};
const names = () => Array.from(container.querySelectorAll('tbody tr')).map(row => row.textContent ?? '');

beforeEach(() => {
    // SAFETY: React's test-environment flag is an intentionally undocumented global absent from the DOM typings.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    // SAFETY: jsdom has no ResizeObserver, so this process-wide test shim supplies its contract.
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class {
        observe() { return undefined; }
        unobserve() { return undefined; }
        disconnect() { return undefined; }
    };
    responses.authors.length = 0;
    responses.editors.length = 0;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});
afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

describe('when replacing the query after its rows were searched', () => {
    beforeEach(async () => {
        await render(AllAuthors);
        await answer(responses.authors);
        await search('Bo');
        await render(AllEditors);
        await answer(responses.editors);
    });

    it('should show the rows of the new query, narrowed by the search', () => { names().should.deep.equal(['Bo Editor']); });
    it('should keep the search text', () => { searchBox().value.should.equal('Bo'); });
});

describe('when replacing the query before the previous one has answered', () => {
    beforeEach(async () => {
        await render(AllAuthors);
        await render(AllEditors);
    });

    describe('and the previous query answers last', () => {
        beforeEach(async () => {
            await answer(responses.editors);
            await answer(responses.authors);
        });

        it('should show the rows of the new query', () => { names().should.deep.equal(['Ada Editor', 'Bo Editor']); });
    });

    describe('and only the previous query has answered', () => {
        beforeEach(async () => answer(responses.authors));

        it('should not show the rows of the previous query', () => { container.textContent!.should.not.contain('Author'); });
    });
});
