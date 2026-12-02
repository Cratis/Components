// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { beforeEach, describe, expect, it } from 'vitest';
import type { JsonSchemaProperty } from '../../../types/JsonSchema';
import type { Property } from '../Property';
import { PropertyType } from '../PropertyType';
import { propertiesToJsonSchema } from '../schemaConversion';

const child: Property = { id: 'child', name: 'child', type: PropertyType.Number };
const childSchema = { properties: { child: { type: 'number' } } };

const cases: ReadonlyArray<[PropertyType, Record<string, unknown>]> = [
    [PropertyType.String, { type: 'string' }],
    [PropertyType.Number, { type: 'number' }],
    [PropertyType.Boolean, { type: 'boolean' }],
    [PropertyType.Date, { type: 'string', format: 'date' }],
    [PropertyType.Time, { type: 'string', format: 'time' }],
    [PropertyType.UniqueIdentifier, { type: 'string', format: 'uuid' }],
    [PropertyType.Object, { type: 'object', ...childSchema }],
    [PropertyType.StringArray, { type: 'array', items: { type: 'string' } }],
    [PropertyType.NumberArray, { type: 'array', items: { type: 'number' } }],
    [PropertyType.ObjectArray, { type: 'array', items: { type: 'object', ...childSchema } }],
];

for (const [type, expected] of cases) {
    describe(`when writing a property of type ${type}`, () => {
        let written: JsonSchemaProperty | undefined;
        beforeEach(() => {
            const children = type === PropertyType.Object || type === PropertyType.ObjectArray ? { children: [child] } : {};
            written = propertiesToJsonSchema([{ id: 'value', name: 'value', type, ...children }]).properties?.value;
        });

        it('should write the schema for the type', () => expect(written).toEqual(expected));
    });
}
