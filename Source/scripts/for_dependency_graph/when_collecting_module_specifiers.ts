// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { moduleSpecifiers } from '../lib/dependency-graph.mjs';

const parse = (text: string, fileName = 'module.ts') =>
    ts.createSourceFile(
        fileName,
        text,
        ts.ScriptTarget.Latest,
        true,
        fileName.endsWith('.js') ? ts.ScriptKind.JS : ts.ScriptKind.TS,
    );

describe('when collecting module specifiers', () => {
    it('should collect every import, re-export, dynamic import and import type in source order', () => {
        const sourceFile = parse(
            [
                "import def from './default.js';",
                "import 'side-effect';",
                "import * as all from 'namespace';",
                "import type { Shape } from './types.js';",
                "export * from './star.js';",
                "export { named } from 'named-package';",
                "export type { Other } from './other-types.js';",
                "const lazy = () => import('./lazy.js');",
                'const templated = () => import(`./templated.js`);',
                "type Imported = import('./imported-type.js').Imported;",
                "let nested: typeof import('nested-package');",
                'export {};',
            ].join('\n'),
        );

        expect(moduleSpecifiers(sourceFile)).toEqual([
            './default.js',
            'side-effect',
            'namespace',
            './types.js',
            './star.js',
            'named-package',
            './other-types.js',
            './lazy.js',
            './templated.js',
            './imported-type.js',
            'nested-package',
        ]);
    });

    it('should keep repeated and empty specifiers', () => {
        const sourceFile = parse(
            "import a from './same.js';\nimport b from './same.js';\nimport '';\n",
        );

        expect(moduleSpecifiers(sourceFile)).toEqual(['./same.js', './same.js', '']);
    });

    it('should collect dynamic imports nested inside other expressions', () => {
        const sourceFile = parse(
            "export const load = async () => (await import('./inner.js')).default(import('./argument.js'));",
            'module.js',
        );

        expect(moduleSpecifiers(sourceFile)).toEqual(['./inner.js', './argument.js']);
    });

    it.each([
        ['a local export list', 'const x = 1;\nexport { x };'],
        ['a computed dynamic import', 'const name = "./computed.js";\nimport(name);'],
        [
            'a template dynamic import with a substitution',
            'const part = "a";\nimport(`./${part}.js`);',
        ],
        [
            'a dynamic import with options',
            "import('./with-options.js', { with: { type: 'json' } });",
        ],
        ['a require call', "const required = require('./required.js');"],
        ['an import-equals declaration', "import legacy = require('./legacy.js');"],
        ['a call to a function named import-like', "load('./not-an-import.js');"],
        [
            'a string that only looks like an import',
            'const text = "import x from \'./fake.js\'";',
        ],
        ['an import from an identifier', 'import x from notAString;'],
        [
            'an import type with a non-literal argument',
            'type Missing = import(notAString);',
        ],
    ])('should ignore %s', (_: string, text: string) => {
        expect(moduleSpecifiers(parse(text))).toEqual([]);
    });
});
