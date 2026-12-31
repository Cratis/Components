// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { an_engine_with_a_worker } from './given/an_engine_with_a_worker';

let context: an_engine_with_a_worker;

beforeEach(() => {
    context = new an_engine_with_a_worker();
});
afterEach(() => context.dispose());

describe('when the worker fails with a request in flight', () => {
    let pending: Promise<number>;

    beforeEach(() => {
        context.reportRunning();
        pending = context.engine.applyFilters([]).then(result => result.count);
        context.fail();
    });

    it('should answer the request on the main thread', async () => {
        (await pending).should.equal(2);
    });
});
