// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { computeApiSurface, typedSubpaths } from '../lib/api-surface.mjs';

let packageDir: string;

const writeManifest = (manifest: Record<string, unknown>) =>
    writeFileSync(path.join(packageDir, 'package.json'), JSON.stringify({ name: 'example', ...manifest }));

const typed = (name: string) => ({ types: `./dist/${name}.d.ts`, import: `./dist/${name}.js` });

describe('when listing typed subpaths', () => {
    beforeEach(() => {
        packageDir = mkdtempSync(path.join(os.tmpdir(), 'api-surface-subpaths-'));
    });
    afterEach(() => rmSync(packageDir, { recursive: true, force: true }));

    it('should list every typed subpath in ordinal order with its declaration entry', () => {
        writeManifest({ exports: { './b': typed('b'), '.': typed('index'), './A': typed('A'), './a': typed('a') } });
        expect(typedSubpaths(packageDir)).toEqual([
            { subpath: '.', entry: path.join(packageDir, 'dist/index.d.ts') },
            { subpath: './A', entry: path.join(packageDir, 'dist/A.d.ts') },
            { subpath: './a', entry: path.join(packageDir, 'dist/a.d.ts') },
            { subpath: './b', entry: path.join(packageDir, 'dist/b.d.ts') },
        ]);
    });

    it('should skip stylesheets and JSON files published as they are', () => {
        writeManifest({ exports: { './styles': './dist/styles.css', './data': './dist/data.json', './Example': typed('Example') } });
        expect(typedSubpaths(packageDir).map(({ subpath }) => subpath)).toEqual(['./Example']);
    });

    it('should list nothing for a package without an exports map', () => {
        writeManifest({});
        expect(typedSubpaths(packageDir)).toEqual([]);
        expect(computeApiSurface(packageDir)).toEqual({});
    });

    it.each([
        ['a null target', null],
        ['a plain script', './dist/x.js'],
        ['an upper-case stylesheet extension', './dist/x.CSS'],
        ['an array of targets', ['./dist/x.js']],
        ['a target without types', { import: './dist/x.js' }],
        ['a target without import', { types: './dist/x.d.ts' }],
        ['a target whose types is not a string', { types: 1, import: './dist/x.js' }],
        ['a target whose import is not a string', { types: './dist/x.d.ts', import: { default: './dist/x.js' } }],
    ])('should refuse %s', (_, target) => {
        writeManifest({ exports: { './Example': typed('Example'), './X': target } });
        expect(() => typedSubpaths(packageDir)).toThrow(
            `The export './X' has a shape this check does not understand: ${JSON.stringify(target)}`,
        );
    });
});
