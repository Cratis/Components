// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_paged_table, FirstQuery, resultOf, SecondQuery } from './given/a_paged_table';

const args = { scope: 'A' };

describe('when a snapshot table replaces its query while the first is in flight', () => {
    let table: a_paged_table;
    let secondWasRequested: boolean;
    let textAfterFirstLateResponse: string;

    beforeEach(async () => {
        table = new a_paged_table();
        await table.render(FirstQuery, args);
        await table.render(SecondQuery, args);
        secondWasRequested = table.wasRequested(SecondQuery, 0, args);
        await table.deliver(FirstQuery, 0, args, resultOf(['Example first row'], 0, 1));
        textAfterFirstLateResponse = table.text;
        await table.deliver(SecondQuery, 0, args, resultOf(['Example second row'], 0, 1));
    });

    afterEach(async () => { await table.dispose(); });

    it('should request the replacement query', () => {
        secondWasRequested.should.equal(true);
    });

    it('should not show the response of the replaced query', () => {
        textAfterFirstLateResponse.should.not.contain('Example first row');
    });

    it('should show the response of the replacement query', () => {
        table.text.should.contain('Example second row');
        table.text.should.not.contain('Example first row');
    });
});

describe('when a snapshot table replaces its query after the first has settled', () => {
    let table: a_paged_table;

    beforeEach(async () => {
        table = new a_paged_table();
        await table.render(FirstQuery, args);
        await table.deliver(FirstQuery, 0, args, resultOf(['Example first row'], 0, 1));
        await table.render(SecondQuery, args);
        await table.deliver(SecondQuery, 0, args, resultOf(['Example second row'], 0, 1));
    });

    afterEach(async () => { await table.dispose(); });

    it('should show the response of the replacement query instead of waiting for it', () => {
        table.text.should.contain('Example second row');
        table.text.should.not.contain('Loading rows');
    });
});
