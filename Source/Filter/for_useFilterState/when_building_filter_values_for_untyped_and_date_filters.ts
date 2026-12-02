// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { buildFilterValues } from '../utils';
import type { FilterDefinition } from '../types';

describe('when building filter values for untyped and date filters', () => {
    let result: ReturnType<typeof buildFilterValues>;

    beforeEach(() => {
        const filters: FilterDefinition[] = [
            { key: 'team', label: 'Team' },
            { key: 'hired', label: 'Hired', type: 'date' },
            { key: 'salary', label: 'Salary', type: 'number' },
        ];
        result = buildFilterValues(filters);
    });

    it('should hold a selection for the untyped and date filters only', () => {
        Object.keys(result).should.deep.equal(['team', 'hired']);
    });

    it('should start each selection empty', () => {
        Object.values(result).every((selection) => selection instanceof Set && selection.size === 0).should.be.true;
    });
});

describe('when building filter values without filters', () => {
    it('should produce no selections', () => {
        Object.keys(buildFilterValues(undefined)).should.have.lengthOf(0);
    });
});
