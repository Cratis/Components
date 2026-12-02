// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { registerDataTableFilterMatcher } from '../DataTableFilterMatcherRegistry';
import { DataTableFilterMatchMode } from '../DataTableFilterMeta';
import { matchesFilterEntry } from '../matchesFilterEntry';

const day = (text: string) => new Date(`${text}T12:00:00`);

describe.each([
    [DataTableFilterMatchMode.StartsWith, 'Example Project', 'EXAMPLE', true],
    [DataTableFilterMatchMode.StartsWith, 'Example Project', 'project', false],
    [DataTableFilterMatchMode.Contains, 'Example Project', 'PLE PRO', true],
    [DataTableFilterMatchMode.Contains, null, 'null', false],
    [DataTableFilterMatchMode.NotContains, 'Example Project', 'sample', true],
    [DataTableFilterMatchMode.NotContains, 'Example Project', 'example', false],
    [DataTableFilterMatchMode.EndsWith, 'Example Project', 'PROJECT', true],
    [DataTableFilterMatchMode.EndsWith, 'Example Project', 'example', false],
    [DataTableFilterMatchMode.Equals, 'Example', 'example', true],
    [DataTableFilterMatchMode.Equals, 42, '42', true],
    [DataTableFilterMatchMode.Equals, 'Example', 'Exampl', false],
    [DataTableFilterMatchMode.NotEquals, 'Example', 'example', false],
    [DataTableFilterMatchMode.NotEquals, 'Example', 'Sample', true],
    [DataTableFilterMatchMode.In, 'b', ['a', 'b'], true],
    [DataTableFilterMatchMode.In, 'B', ['a', 'b'], false],
    [DataTableFilterMatchMode.In, 'b', 'abc', false],
    [DataTableFilterMatchMode.Between, 5, [1, 10], true],
    [DataTableFilterMatchMode.Between, '10', ['1', '10'], true],
    [DataTableFilterMatchMode.Between, 11, [1, 10], false],
    [DataTableFilterMatchMode.Between, 0, [1, 10], false],
    [DataTableFilterMatchMode.Between, 5, [1], false],
    [DataTableFilterMatchMode.Between, 5, '1,10', false],
    [DataTableFilterMatchMode.LessThan, 4, 5, true],
    [DataTableFilterMatchMode.LessThan, 5, 5, false],
    [DataTableFilterMatchMode.LessThanOrEqual, 5, '5', true],
    [DataTableFilterMatchMode.LessThanOrEqual, 6, 5, false],
    [DataTableFilterMatchMode.GreaterThan, '6', 5, true],
    [DataTableFilterMatchMode.GreaterThan, 5, 5, false],
    [DataTableFilterMatchMode.GreaterThanOrEqual, 5, 5, true],
    [DataTableFilterMatchMode.GreaterThanOrEqual, 4, 5, false],
    [DataTableFilterMatchMode.DateIs, day('2026-03-04'), day('2026-03-04'), true],
    [DataTableFilterMatchMode.DateIs, day('2026-03-04'), day('2026-03-05'), false],
    [DataTableFilterMatchMode.DateIs, 'not a date', 'also not a date', true],
    [DataTableFilterMatchMode.DateIsNot, day('2026-03-04'), day('2026-03-05'), true],
    [DataTableFilterMatchMode.DateIsNot, day('2026-03-04'), day('2026-03-04'), false],
    [DataTableFilterMatchMode.DateBefore, day('2026-03-03'), day('2026-03-04'), true],
    [DataTableFilterMatchMode.DateBefore, day('2026-03-04'), day('2026-03-04'), false],
    [DataTableFilterMatchMode.DateBefore, 'not a date', day('2026-03-04'), false],
    [DataTableFilterMatchMode.DateBefore, day('2026-03-03'), 'not a date', false],
    [DataTableFilterMatchMode.DateAfter, day('2026-03-05'), day('2026-03-04'), true],
    [DataTableFilterMatchMode.DateAfter, day('2026-03-04'), day('2026-03-04'), false],
    [DataTableFilterMatchMode.DateAfter, 'not a date', day('2026-03-04'), false],
    [DataTableFilterMatchMode.DateAfter, day('2026-03-05'), 'not a date', false],
] as const)('when matching with %s against %o and filter %o', (matchMode, value, filter, expected) => {
    it(`should answer ${expected}`, () => {
        matchesFilterEntry(value, { value: filter, matchMode }).should.equal(expected);
    });
});

describe('when matching with an unknown match mode', () => {
    it('should not match the value', () => {
        matchesFilterEntry('Example', { value: 'Example', matchMode: 'sample.unregistered' }).should.equal(false);
    });
});

describe('when matching with a registered custom match mode', () => {
    let received: unknown[];
    let result: boolean;

    beforeEach(() => {
        received = [];
        const registration = registerDataTableFilterMatcher('sample.matchesSeven', (value, filter) => {
            received.push(value, filter);
            return value === 7;
        });
        try {
            result = matchesFilterEntry(7, { value: 'seven', matchMode: registration.matchMode });
        } finally {
            registration.unregister();
        }
    });

    it('should hand the value and filter to the custom matcher', () => {
        received.should.deep.equal([7, 'seven']);
    });

    it('should answer what the custom matcher answers', () => {
        result.should.equal(true);
    });
});
