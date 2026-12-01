// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, expect, it } from 'vitest';
import { assertMappedToken } from '../lib/published-source-maps.mjs';

const entry = 'package/dist/esm/Example.js';
const source = 'package/src/Example.ts';

/**
 * `export const answer = 42;` with segments at columns 0, 13 (`answer`) and 22 (`42`), each mapped
 * to the same column on the first line of the source.
 */
const archive = (code = 'export const answer = 42;\n//# sourceMappingURL=Example.js.map', mappings = 'AAAA,aAAa,SAAS') =>
    new Map([
        [entry, Buffer.from(code, 'utf8')],
        [`${entry}.map`, Buffer.from(JSON.stringify({ version: 3, sources: ['../../src/Example.ts'], mappings }), 'utf8')],
    ]);

describe('when checking a mapped token', () => {
    it('should accept a token mapped to the expected original position', () =>
        expect(() => assertMappedToken(archive(), entry, 'answer', 1, source, 1, 13)).not.toThrow());

    it('should accept a token offset that lands on an exact segment', () =>
        expect(() => assertMappedToken(archive(), entry, '= 42', 1, source, 1, 22, 2)).not.toThrow());

    it('should reject a token that is not on the generated line', () =>
        expect(() => assertMappedToken(archive(), entry, 'question', 1, source, 1, 13))
            .toThrow(`${entry}:1 is missing question`));

    it('should reject a token offset that has no exact segment', () =>
        expect(() => assertMappedToken(archive(), entry, 'answer', 1, source, 1, 14, 1))
            .toThrow(`${entry}:1:14 (answer) has no exact segment`));

    it.each([
        { reason: 'line', sourceEntry: source, sourceLine: 2, sourceColumn: 13 },
        { reason: 'column', sourceEntry: source, sourceLine: 1, sourceColumn: 7 },
        { reason: 'source', sourceEntry: 'package/src/Other.ts', sourceLine: 1, sourceColumn: 13 },
    ])('should reject a token mapped to another original $reason', ({ sourceEntry, sourceLine, sourceColumn }) =>
        expect(() => assertMappedToken(archive(), entry, 'answer', 1, sourceEntry, sourceLine, sourceColumn))
            .toThrow(`${entry}:1:13 (answer) has a stale or incorrect source mapping`));

    it('should reject a token whose only segment starts before it', () =>
        expect(() => assertMappedToken(archive(undefined, 'AAAA'), entry, 'answer', 1, source, 1, 13))
            .toThrow(`${entry}:1:13 (answer) has a stale or incorrect source mapping`));

    it.each([0, 3])('should reject generated line %i that is outside the file', (generatedLine) =>
        expect(() => assertMappedToken(archive(), entry, 'answer', generatedLine, source, 1, 13))
            .toThrow(`${entry} has no line ${generatedLine}`));

    it('should reject a generated file without a sourceMappingURL', () =>
        expect(() => assertMappedToken(archive('export const answer = 42;'), entry, 'answer', 1, source, 1, 13))
            .toThrow(`${entry} has no sourceMappingURL`));
});
