// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { beforeEach, describe, expect, it } from 'vitest';
import type { JsonSchema } from '../../../types/JsonSchema';
import type { PropertyType } from '../PropertyType';
import { propertiesToJsonSchema } from '../schemaConversion';

describe('when writing a property whose type name matches an inherited object member', () => {
    let written: JsonSchema;
    beforeEach(() => {
        written = propertiesToJsonSchema([
            { id: 'a', name: 'a', type: 'constructor' as PropertyType },
            { id: 'b', name: 'b', type: 'toString' as PropertyType },
        ]);
    });

    it('should fall back to a string schema for the first', () => expect(written.properties?.a).toEqual({ type: 'string' }));
    it('should fall back to a string schema for the second', () => expect(written.properties?.b).toEqual({ type: 'string' }));
});

describe('when writing a property named __proto__', () => {
    let written: JsonSchema;
    beforeEach(() => {
        written = propertiesToJsonSchema([{ id: 'p', name: '__proto__', type: 'number' as PropertyType }]);
    });

    it('should keep it as an own property', () => expect(Object.keys(written.properties ?? {})).toEqual(['__proto__']));
    it('should write its schema', () => expect(Object.getOwnPropertyDescriptor(written.properties, '__proto__')?.value).toEqual({ type: 'number' }));
    it('should survive serialization', () => expect(JSON.parse(JSON.stringify(written)).properties).toHaveProperty(['__proto__']));
});
