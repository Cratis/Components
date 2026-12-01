// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { rmSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { resolveBarrelsFromExports } from '../verify-api-docs.mjs';
import { createFixture, subpath } from './given/a_fixture_package';

let root: string;

const resolve = (exports: Record<string, unknown>) => {
    const { fileToSubpaths, problems } = resolveBarrelsFromExports({ name: '@fixture/pkg', exports }, root);
    return { barrels: [...fileToSubpaths.entries()], problems };
};

describe('when resolving barrels from exports', () => {
    beforeEach(() => {
        root = createFixture({
            'index.ts': '',
            'Widget/index.ts': '',
            'Widget/index.tsx': '',
            'Plain/index.ts': '',
        });
    });
    afterEach(() => rmSync(root, { recursive: true, force: true }));

    it('should map every JS subpath to its source barrel, preferring .tsx over .ts', () =>
        resolve({
            '.': { types: './dist/esm/index.d.ts', import: './dist/esm/index.js' },
            './Widget': subpath('Widget'),
            './Widget/alias': { types: 'dist/esm/Widget/index.d.ts' },
            './Plain': './dist/esm/Plain/index.d.ts',
            './Default': { default: './dist/esm/Plain/index.d.ts' },
        }).should.deep.equal({
            barrels: [
                [path.join(root, 'index.ts'), ['.']],
                [path.join(root, 'Widget/index.tsx'), ['./Widget', './Widget/alias']],
                [path.join(root, 'Plain/index.ts'), ['./Plain', './Default']],
            ],
            problems: [],
        }));

    it('should skip the manifest, stylesheets, JSON assets and entries without types', () =>
        resolve({
            './package.json': './package.json',
            './styles.css': './dist/styles.css',
            './theme': { types: './dist/esm/Widget/index.d.ts', import: './dist/theme.css' },
            './data': { types: './dist/data.json' },
            './runtime': { import: './dist/esm/Widget/index.js' },
            './nothing': null,
        }).should.deep.equal({ barrels: [], problems: [] }));

    it('should report every subpath whose source barrel is missing and keep the rest', () =>
        resolve({
            './Missing': subpath('Missing'),
            './Widget': subpath('Widget'),
            './Compiled': './dist/esm/Plain/index.js',
        }).should.deep.equal({
            barrels: [[path.join(root, 'Widget/index.tsx'), ['./Widget']]],
            problems: [
                './Missing: no source file found for ./dist/esm/Missing/index.d.ts (tried Missing/index.tsx, Missing/index.ts)',
                './Compiled: no source file found for ./dist/esm/Plain/index.js (tried Plain/index.js.tsx, Plain/index.js.ts)',
            ],
        }));

    it('should resolve nothing for a manifest without an exports map', () => {
        const { fileToSubpaths, problems } = resolveBarrelsFromExports({ name: '@fixture/pkg' }, root);
        fileToSubpaths.size.should.equal(0);
        problems.should.deep.equal([]);
    });
});
