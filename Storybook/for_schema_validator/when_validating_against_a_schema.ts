// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, it } from 'vitest';
import { validateAgainstSchema } from '../scripts/lib/schema-validator.mjs';

describe('when validating against a schema', () => {
    it('should accept a candidate that satisfies every rule', () =>
        validateAgainstSchema(
            { name: 'button', tags: ['a', 'b'], size: 2, mode: 'dark', extra: { on: true } },
            {
                type: 'object',
                required: ['name'],
                minProperties: 1,
                maxProperties: 5,
                propertyNames: { pattern: '^[a-z]+$' },
                properties: {
                    name: { type: 'string', minLength: 1, maxLength: 10, pattern: '^\\p{Ll}+$' },
                    tags: { type: 'array', minItems: 1, maxItems: 3, uniqueItems: true, items: { type: 'string' } },
                    size: { type: 'integer', enum: [1, 2] },
                    mode: { const: 'dark' },
                },
                additionalProperties: { type: 'object' },
            },
        ).should.deep.equal([]));

    it.each([
        ['an array', [], 'array'],
        ['null', null, 'null'],
        ['an integer', 1, 'integer'],
        ['a fraction', 1.5, 'number'],
        ['an object', {}, 'object'],
        ['a boolean', true, 'boolean'],
        ['undefined', undefined, 'undefined'],
    ])('should name %s by its JSON type and report nothing else for it', (_, candidate, type) => {
        validateAgainstSchema(candidate, { type: 'string', const: 'x', minLength: 5, allOf: [{ const: 'y' }] })
            .should.deep.equal([`$: expected string, got ${type}`]);
    });

    it('should treat an integer as a number', () =>
        validateAgainstSchema(1, { type: 'number' }).should.deep.equal([]));

    it('should not treat a fraction as an integer', () =>
        validateAgainstSchema(1.5, { type: 'integer' }).should.deep.equal(['$: expected integer, got number']));

    it('should compare constants and enumerations as JSON', () => {
        validateAgainstSchema({ a: [1] }, { const: { a: [1] }, enum: [{ a: [1] }] }).should.deep.equal([]);
        validateAgainstSchema({ a: [2] }, { const: { a: [1] }, enum: [1, 'x'] }).should.deep.equal([
            '$: expected {"a":[1]}',
            '$: value is outside the declared enum',
        ]);
    });

    it('should check a null constant when one is declared', () =>
        validateAgainstSchema(0, { const: null }).should.deep.equal(['$: expected null']));

    it('should only check a constant the rule declares itself', () =>
        validateAgainstSchema('y', Object.create({ const: 'x' })).should.deep.equal([]));

    it('should report every violated string rule in order', () =>
        validateAgainstSchema('Ab', { minLength: 3, pattern: '^[a-z]+$' }).should.deep.equal([
            '$: must have at least 3 characters',
            '$: does not match ^[a-z]+$',
        ]));

    it('should report strings over their maximum length', () =>
        validateAgainstSchema('abcd', { maxLength: 3 }).should.deep.equal(['$: must have no more than 3 characters']));

    it('should match string patterns in unicode mode', () =>
        validateAgainstSchema('é', { pattern: '^\\p{L}$' }).should.deep.equal([]));

    it('should only apply string rules to strings', () =>
        validateAgainstSchema(12345, { maxLength: 1, pattern: '^$' }).should.deep.equal([]));

    it('should report array size, duplicates and each item problem at its index in order', () =>
        validateAgainstSchema([1, 'b', 1], { maxItems: 2, uniqueItems: true, items: { type: 'integer' } }).should.deep.equal([
            '$: must contain no more than 2 items',
            '$: items must be unique',
            '$[1]: expected integer, got string',
        ]));

    it('should report arrays under their minimum size and compare items as JSON for uniqueness', () =>
        validateAgainstSchema([{ a: 1 }, { a: 1 }], { minItems: 3, uniqueItems: true }).should.deep.equal([
            '$: must contain at least 3 items',
            '$: items must be unique',
        ]));

    it('should only apply array rules to arrays', () =>
        validateAgainstSchema({ length: 0 }, { minItems: 1, items: { type: 'string' } }).should.deep.equal([]));

    it('should report object size, required properties and then each property in key order', () =>
        validateAgainstSchema(
            { Bad: 1, known: 'x', other: 2 },
            {
                maxProperties: 2,
                required: ['missing', 'known', 'absent'],
                propertyNames: { pattern: '^[a-z]+$' },
                properties: { known: { type: 'integer' } },
                additionalProperties: false,
            },
        ).should.deep.equal([
            '$: must contain no more than 2 properties',
            "$: missing required property 'missing'",
            "$: missing required property 'absent'",
            '$.Bad (property name): does not match ^[a-z]+$',
            "$: unknown property 'Bad'",
            '$.known: expected integer, got string',
            "$: unknown property 'other'",
        ]));

    it('should report objects under their minimum size', () =>
        validateAgainstSchema({}, { minProperties: 1 }).should.deep.equal(['$: must contain at least 1 properties']));

    it('should validate additional properties against a rule, and allow them when unconstrained', () => {
        validateAgainstSchema({ a: 1, b: 'x' }, { properties: { a: {} }, additionalProperties: { type: 'string' } }).should.deep.equal([]);
        validateAgainstSchema({ b: 1 }, { additionalProperties: { type: 'string' } }).should.deep.equal(['$.b: expected string, got integer']);
        validateAgainstSchema({ b: 1 }, { additionalProperties: true }).should.deep.equal([]);
    });

    it('should treat a property only declared through the prototype as additional', () =>
        validateAgainstSchema({ constructor: 1 }, { properties: {}, additionalProperties: false }).should.deep.equal([
            "$: unknown property 'constructor'",
        ]));

    it('should reject a property declared with a false rule even when additional properties are allowed', () =>
        validateAgainstSchema({ a: 1 }, { properties: { a: false } }).should.deep.equal([
            "$: property 'a' is not allowed",
        ]));

    it('should accept a property declared with a true rule', () =>
        validateAgainstSchema({ a: 1 }, { properties: { a: true }, additionalProperties: false }).should.deep.equal([]));

    it('should require properties to be own', () =>
        validateAgainstSchema(Object.create({ name: 'x' }), { required: ['name'] }).should.deep.equal([
            "$: missing required property 'name'",
        ]));

    it('should only apply object rules to plain objects', () =>
        validateAgainstSchema([], { required: ['a'], minProperties: 1 }).should.deep.equal([]));

    it('should nest locations through properties and items', () =>
        validateAgainstSchema({ list: [{ id: 1 }] }, { properties: { list: { items: { properties: { id: { type: 'string' } } } } } })
            .should.deep.equal(['$.list[0].id: expected string, got integer']));

    it('should apply every allOf rule at the same location', () =>
        validateAgainstSchema('x', { allOf: [{ minLength: 2 }, { const: 'y' }] }).should.deep.equal([
            '$: must have at least 2 characters',
            '$: expected "y"',
        ]));

    it('should apply then only when the if rule passes', () => {
        const schema = { if: { const: 'a' }, then: { minLength: 2 } };
        validateAgainstSchema('a', schema).should.deep.equal(['$: must have at least 2 characters']);
        validateAgainstSchema('b', schema).should.deep.equal([]);
        validateAgainstSchema('a', { if: { const: 'a' } }).should.deep.equal([]);
    });

    it.each([
        ['none', 'z', ['$: must match exactly one alternative, matched 0']],
        ['one', 'a', []],
        ['two', 'ab', ['$: must match exactly one alternative, matched 2']],
    ])('should require exactly one oneOf alternative when %s match', (_, candidate, problems) => {
        validateAgainstSchema(candidate, { oneOf: [{ pattern: '^a' }, { minLength: 2 }, { const: 'never' }] })
            .should.deep.equal(problems);
    });

    it('should report keyword groups in order: value, string, composition', () =>
        validateAgainstSchema('a', { const: 'b', minLength: 2, allOf: [{ maxLength: 0 }], if: {}, then: { pattern: 'z' }, oneOf: [] })
            .should.deep.equal([
                '$: expected "b"',
                '$: must have at least 2 characters',
                '$: must have no more than 0 characters',
                '$: does not match z',
                '$: must match exactly one alternative, matched 0',
            ]));

    it('should resolve local references, including escaped segments, ignoring keywords beside the reference', () =>
        validateAgainstSchema(
            { a: 'x', b: 1 },
            {
                properties: { a: { $ref: '#/$defs/a~1b~0c', type: 'integer' }, b: { $ref: '#/$defs/b' } },
                $defs: { 'a/b~c': { minLength: 2 }, b: { $ref: '#/$defs/c' }, c: { type: 'string' } },
            },
        ).should.deep.equal(['$.a: must have at least 2 characters', '$.b: expected string, got integer']));

    it('should resolve recursive references from the root schema', () =>
        validateAgainstSchema(
            { child: { child: {}, extra: 1 } },
            { $ref: '#/$defs/node', $defs: { node: { properties: { child: { $ref: '#/$defs/node' } }, additionalProperties: false } } },
        ).should.deep.equal(["$.child: unknown property 'extra'"]));

    it.each([
        ['an external reference', 'other.json#/a', "Unsupported schema reference 'other.json#/a'."],
        ['the whole document', '#', "Unsupported schema reference '#'."],
        ['a missing definition', '#/$defs/missing', "Unresolved schema reference '#/$defs/missing'."],
        ['a path through a non-object', '#/$defs/text/length', "Unresolved schema reference '#/$defs/text/length'."],
        ['an inherited name', '#/$defs/constructor', "Unresolved schema reference '#/$defs/constructor'."],
        ['a value that is not a rule', '#/$defs/text', "Schema reference '#/$defs/text' does not resolve to a rule."],
        ['a list', '#/$defs/list', "Schema reference '#/$defs/list' does not resolve to a rule."],
    ])('should refuse %s', (_, reference, message) => {
        (() => validateAgainstSchema('x', { $ref: reference, $defs: { text: 'abc', list: [] } })).should.throw(message);
    });

    it('should evaluate the if rule even without a then rule', () =>
        (() => validateAgainstSchema('x', { if: { $ref: '#/missing' } })).should.throw("Unresolved schema reference '#/missing'."));
});
