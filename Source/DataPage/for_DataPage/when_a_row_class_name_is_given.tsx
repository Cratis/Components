// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import {
    ObservableQueryFor,
    type IObservableQueryFor,
    type IQueryFor,
    type ObservableQuerySubscription,
    type QueryResult,
} from '@cratis/arc/queries';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { Column } from '../../DataTables/Column';
import { DataPage } from '../DataPage';
import { aMobileViewport } from '../../DataTables/for_DataTableCore/given/a_mobile_viewport';
import { render, unmount, type DataPageInTheDom } from './given/a_data_page';
import { PersonsQuery, resetQueryResult, type Person } from './given/a_paged_query_result';

vi.mock('@cratis/arc.react/queries', async () => {
    const { arcQueryHooks } = await import('./given/a_paged_query_result');
    return arcQueryHooks();
});

class DemoObservableQuery extends ObservableQueryFor<Person, object> {
    readonly route = '/api/demo/rows';
    readonly defaultValue: Person = {
        id: 0,
        name: 'Demo row',
        email: 'demo@example.invalid',
    };
    readonly parameterDescriptors = [];
    get requiredRequestParameters() {
        return [];
    }
    constructor() {
        super(Object, true);
    }
    override subscribe(
        _callback: (result: QueryResult<Person>) => void,
    ): ObservableQuerySubscription<Person> {
        throw new Error('The paging hook must be replaced in this specification.');
    }
}

type DemoQuery = IQueryFor<Person, object> | IObservableQueryFor<Person, object>;

const layouts = [
    { name: 'table', width: 1024, part: 'row' },
    { name: 'card', width: 320, part: 'card' },
];

for (const query of [PersonsQuery, DemoObservableQuery]) {
    for (const layout of layouts) {
        describe(`when a row class name is given with ${query.name} in the ${layout.name} layout`, () => {
            let page: DataPageInTheDom;

            beforeEach(async () => {
                resetQueryResult();
                aMobileViewport(layout.width);
                page = await render(
                    <DataPage<DemoQuery, Person, object>
                        title='Demo rows'
                        query={query}
                        emptyMessage='No demo rows'
                        mobileLayout='cards'
                        rowClassName={(person) => (person.id === 2 ? 'fully-booked' : '')}
                    >
                        <DataPage.Columns>
                            <Column field='name' header='Name' />
                        </DataPage.Columns>
                    </DataPage>,
                );
            });
            afterEach(async () => {
                await unmount(page);
                vi.unstubAllGlobals();
            });

            it('should add the class returned for the row data', () => {
                Array.from(page.container.querySelectorAll(`[data-cratis-part="${layout.part}"]`))
                    .filter((element) => element.classList.contains('fully-booked'))
                    .map((element) => element.textContent?.endsWith('Person 2'))
                    .should.deep.equal([true]);
            });
        });
    }
}
