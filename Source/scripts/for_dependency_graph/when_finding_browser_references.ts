// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { browserRuntimeReferences } from '../lib/dependency-graph.mjs';

const referencesIn = (text: string) =>
    browserRuntimeReferences(
        ts.createSourceFile(
            'module.ts',
            text,
            ts.ScriptTarget.Latest,
            true,
            ts.ScriptKind.TS,
        ),
    );

describe('when finding browser references', () => {
    it.each([
        ['a property name in a member access', 'local.window.open();'],
        ['a property assignment name', 'const options = { document: 1 };'],
        ['a method name', 'class Host { document() { return 1; } }'],
        ['a property declaration name', 'class Host { window = 1; }'],
        ['a variable name', 'const navigator = 1;'],
        ['a parameter name', 'export const read = (location: number) => 1;'],
        ['a function name', 'function localStorage() { return 1; }'],
        ['a class name', 'class Event {}'],
        ['a default import', "import window from 'host';"],
        ['a named import', "import { document } from 'host';"],
        ['an aliased named import', "import { local as document } from 'host';"],
        ['a namespace import', "import * as window from 'host';"],
        [
            'an export specifier',
            "import { local } from 'host';\nexport { local as document };",
        ],
        ['a re-exported name', "export { window } from 'host';"],
        [
            'an identifier that is not a browser global',
            'const element = 1;\nelement.focus();',
        ],
    ])('should ignore %s', (_: string, text: string) => {
        expect(referencesIn(text)).toEqual([]);
    });

    it.each([
        ['a bare call', 'window.addEventListener("load", () => {});', ['window']],
        [
            'a member-access object',
            'const width = document.body.clientWidth;',
            ['document'],
        ],
        ['a shorthand property', 'const host = { window };', ['window']],
        [
            'a destructuring binding element',
            'const { document } = globalThis;',
            ['document'],
        ],
        [
            'a property signature name',
            'export interface Port { window: number; }',
            ['window'],
        ],
        ['a type reference', 'export type Target = HTMLElement;', ['HTMLElement']],
        ['a typeof query', 'export type Host = typeof window;', ['window']],
        ['a variable initializer', 'const host = window;', ['window']],
        ['an argument', 'register(document);', ['document']],
    ])('should report %s', (_: string, text: string, expected: string[]) => {
        expect(referencesIn(text)).toEqual(expected);
    });

    it('should report each global once and sorted by name', () => {
        expect(
            referencesIn(
                'window.open(); document.title; window.close(); export type E = Event | HTMLElement;',
            ),
        ).toEqual(['Event', 'HTMLElement', 'document', 'window']);
    });

    it('should report nothing for a source file parsed without parent pointers', () => {
        expect(
            browserRuntimeReferences(
                ts.createSourceFile(
                    'module.ts',
                    'window.open();',
                    ts.ScriptTarget.Latest,
                    false,
                ),
            ),
        ).toEqual([]);
    });

    it('should report a global used as a value even when the same name is also declared', () => {
        expect(referencesIn('function local(window: number) { return window; }')).toEqual(
            ['window'],
        );
    });
});
