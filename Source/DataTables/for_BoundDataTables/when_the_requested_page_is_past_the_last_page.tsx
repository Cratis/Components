// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_paged_table, FirstQuery, resultOf } from './given/a_paged_table';

const wide = { scope: 'wide' };
const narrow = { scope: 'narrow' };
const names = (prefix: string, count: number) =>
    Array.from({ length: count }, (_, index) => `${prefix} ${index}`);

describe('when narrowing a snapshot table on a later page leaves one page of matches', () => {
    let table: a_paged_table;
    let requestedLastPage: boolean;
    let textWhileCorrecting: string;

    beforeEach(async () => {
        table = new a_paged_table();
        await table.render(FirstQuery, wide);
        await table.deliver(FirstQuery, 0, wide, resultOf(names('Wide', 20), 0, 21));
        await table.goToNextPage();
        await table.deliver(FirstQuery, 1, wide, resultOf(names('Wide', 1), 1, 21));

        await table.render(FirstQuery, narrow);
        // Arc counts the matches before applying the offset: nothing on page 1, five in total.
        await table.deliver(FirstQuery, 1, narrow, resultOf([], 1, 5));
        textWhileCorrecting = table.text;
        requestedLastPage = table.wasRequested(FirstQuery, 0, narrow);
        await table.deliver(FirstQuery, 0, narrow, resultOf(names('Match', 5), 0, 5));
    });

    afterEach(async () => { await table.dispose(); });

    it('should request the last valid page', () => {
        requestedLastPage.should.equal(true);
    });

    it('should show loading, not the empty state, while it does', () => {
        textWhileCorrecting.should.contain('Loading rows');
        textWhileCorrecting.should.not.contain('No rows');
    });

    it('should show the matching rows', () => {
        table.text.should.contain('Match 0');
        table.text.should.contain('Match 4');
    });
});
