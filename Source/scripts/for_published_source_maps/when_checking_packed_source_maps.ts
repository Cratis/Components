// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, expect, it } from 'vitest';
import { assertPackedSourceMaps } from '../lib/published-source-maps.mjs';

type SourceMap = Record<string, unknown>;

const javaScript = 'package/dist/esm/Example.js';
const declaration = 'package/dist/esm/Example.d.ts';
const javaScriptMap = `${javaScript}.map`;
const declarationMap = `${declaration}.map`;

const generated = (code: string, mapName?: string) =>
    mapName ? `${code}\n//# sourceMappingURL=${mapName}` : code;

const map = (overrides: SourceMap = {}) =>
    JSON.stringify({ version: 3, sources: ['../../src/Example.ts'], mappings: 'AAAA', ...overrides });

/** A packed archive whose rewritten JavaScript and declaration each ship a valid map. */
const archive = (overrides: Record<string, string | undefined> = {}) => {
    const files: Record<string, string | undefined> = {
        'package/package.json': '{}',
        'package/src/Example.ts': 'export const answer = 42;\n',
        [javaScript]: generated('export const answer = 42;', 'Example.js.map'),
        [javaScriptMap]: map(),
        [declaration]: generated('export declare const answer = 42;', 'Example.d.ts.map'),
        [declarationMap]: map(),
        ...overrides,
    };
    return new Map(
        Object.entries(files)
            .filter((entry): entry is [string, string] => entry[1] !== undefined)
            .map(([name, content]) => [name, Buffer.from(content, 'utf8')]),
    );
};

const rewritten = (...files: string[]) => new Set(files.length ? files : [javaScript, declaration]);

const check = (entries: Map<string, Buffer>, rewrittenFiles = rewritten()) =>
    () => assertPackedSourceMaps(entries, rewrittenFiles);

describe('when checking packed source maps', () => {
    it('should count each rewritten JavaScript file and declaration it checked', () =>
        expect(assertPackedSourceMaps(archive(), rewritten())).toEqual({ rewrittenJavaScript: 1, rewrittenDeclarations: 1 }));

    it('should not count a mapped file that was not rewritten', () =>
        expect(assertPackedSourceMaps(archive({
            'package/dist/esm/Other.js': generated('export const other = 1;', 'Other.js.map'),
            'package/dist/esm/Other.js.map': map(),
        }), rewritten())).toEqual({ rewrittenJavaScript: 1, rewrittenDeclarations: 1 }));

    it('should ignore files outside the ESM output and files that are neither JavaScript nor declarations', () =>
        expect(check(archive({
            'package/dist/cjs/Example.js': generated('module.exports = {};', '../../../../outside.map'),
            'package/dist/esm/styles.css': generated('.a {}', 'missing.css.map'),
        }))).not.toThrow());

    it('should accept an unmapped file that was not rewritten', () =>
        expect(check(archive({ 'package/dist/esm/Plain.js': 'export const plain = 1;' }))).not.toThrow());

    it('should accept a map source that only its sourcesContent carries', () =>
        expect(check(archive({
            'package/src/Example.ts': undefined,
            [javaScriptMap]: map({ sourcesContent: ['export const answer = 42;\n'] }),
        }))).not.toThrow());

    it('should resolve a map source against its sourceRoot', () =>
        expect(check(archive({
            [javaScriptMap]: map({ sourceRoot: '../../', sources: ['src/Example.ts'] }),
        }))).not.toThrow());

    it('should accept a declaration map whose source is only in a linked workspace', () =>
        expect(check(archive({ [declarationMap]: map({ sources: ['../../../elsewhere/Example.ts'] }) }))).not.toThrow());

    it.each([
        {
            reason: 'a rewritten file has no sourceMappingURL',
            overrides: { [javaScript]: 'export const answer = 42;', [javaScriptMap]: undefined },
            message: `${javaScript} was rewritten without a map`,
        },
        {
            reason: 'the referenced map is missing',
            overrides: { [javaScriptMap]: undefined },
            message: `Missing packed file ${javaScriptMap}`,
        },
        {
            reason: 'the map reference leaves the archive',
            overrides: { [javaScript]: generated('export const answer = 42;', '../../../../outside.map') },
            message: `${javaScript} has an unsafe map reference`,
        },
        {
            reason: 'the map is not version 3',
            overrides: { [javaScriptMap]: map({ version: 2 }) },
            message: `${javaScriptMap} has an invalid version`,
        },
        {
            reason: 'the map has no mappings',
            overrides: { [javaScriptMap]: map({ mappings: undefined }) },
            message: `${javaScriptMap} has no mappings`,
        },
        {
            reason: 'a declaration map embeds sourcesContent',
            overrides: { [declarationMap]: map({ sourcesContent: ['export const answer = 42;\n'] }) },
            message: `${declarationMap} must not embed sourcesContent in a declaration map`,
        },
        {
            reason: 'a JavaScript map source is neither in the archive nor in sourcesContent',
            overrides: { [javaScriptMap]: map({ sources: ['../../src/Missing.ts'], sourcesContent: [undefined] }) },
            message: `${javaScriptMap} cannot resolve source ../../src/Missing.ts in the archive and has no sourcesContent`,
        },
        {
            reason: 'a map has no generated file',
            overrides: { 'package/dist/esm/Orphan.js.map': map() },
            message: 'package/dist/esm/Orphan.js.map is orphaned',
        },
        {
            reason: 'a generated file does not reference its map',
            overrides: {
                'package/dist/esm/Plain.js': 'export const plain = 1;',
                'package/dist/esm/Plain.js.map': map(),
            },
            message: 'package/dist/esm/Plain.js.map is unreferenced',
        },
    ])('should reject the archive when $reason', ({ overrides, message }) =>
        expect(check(archive(overrides))).toThrow(message));

    it('should check the sources of a mapped JavaScript file that was not rewritten', () =>
        expect(check(archive({
            'package/dist/esm/Other.js': generated('export const other = 1;', 'Other.js.map'),
            'package/dist/esm/Other.js.map': map({ sources: ['../../src/Missing.ts'] }),
        }))).toThrow('package/dist/esm/Other.js.map cannot resolve source ../../src/Missing.ts'));

    it('should reject a rewritten file that is not in the archive', () =>
        expect(check(archive(), rewritten(javaScript, declaration, 'package/dist/esm/Gone.js')))
            .toThrow('Not every rewritten file was found in the packed artifact'));

    it('should reject a run that checked no rewritten JavaScript', () =>
        expect(check(archive(), rewritten(declaration))).toThrow('No rewritten JavaScript was checked'));

    it('should reject a run that checked no rewritten declarations', () =>
        expect(check(archive(), rewritten(javaScript))).toThrow('No rewritten declarations were checked'));
});
