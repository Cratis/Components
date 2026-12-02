// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { buildFilterValues, buildRangeValues } from '../utils';
import type { FilterDefinition } from '../types';

const names = ['__proto__', 'constructor', 'toString', 'hasOwnProperty'];

describe('when filter keys name object members', () => {
    names.forEach((name) => {
        describe(`and the key is ${name}`, () => {
            let selections: ReturnType<typeof buildFilterValues>;
            let ranges: ReturnType<typeof buildRangeValues>;

            beforeEach(() => {
                const text: FilterDefinition = { key: name, label: 'Text', type: 'string' };
                const numeric: FilterDefinition = { key: name, label: 'Number', type: 'number' };
                selections = buildFilterValues([text]);
                ranges = buildRangeValues([numeric]);
            });

            it('should give the selections an own entry', () => {
                Object.hasOwn(selections, name).should.be.true;
                (Object.getOwnPropertyDescriptor(selections, name)!.value as Set<string>).should.be.instanceOf(Set);
            });
            it('should give the ranges an own entry', () => {
                Object.hasOwn(ranges, name).should.be.true;
                (Object.getOwnPropertyDescriptor(ranges, name)!.value === null).should.be.true;
            });
            it('should keep ordinary prototypes', () => {
                (Object.getPrototypeOf(selections) === Object.prototype).should.be.true;
                (Object.getPrototypeOf(ranges) === Object.prototype).should.be.true;
            });
        });
    });
});
