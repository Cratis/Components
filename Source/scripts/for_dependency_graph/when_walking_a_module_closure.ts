// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { closureOf, closureTouchesSpatialDirectory } from '../lib/dependency-graph.mjs';

const roots: string[] = [];

afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const emitted = (files: Record<string, string>) => {
    const root = mkdtempSync(path.join(tmpdir(), 'cratis-closure-'));
    roots.push(root);
    for (const [file, text] of Object.entries(files)) {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        writeFileSync(path.join(root, file), text);
    }
    return root;
};

describe('when walking a module closure', () => {
    it('should visit relative modules depth first from the last specifier and collect sorted externals', () => {
        const root = emitted({
            'index.js': [
                "import './first.js';",
                "import 'zeta';",
                "export * from './Nested/second.js';",
                "const lazy = () => import('./lazy.js');",
                "import 'alpha';",
            ].join('\n'),
            'first.js': "import './index.js';\nimport 'beta';",
            'Nested/second.js':
                "import '../first.js';\nimport './third.js';\nimport 'alpha';",
            'Nested/third.js': "import 'gamma/sub';",
            'lazy.js': "import './Nested/third.js';",
        });

        expect(closureOf(path.join(root, 'index.js'), root)).toEqual({
            files: [
                'index.js',
                'lazy.js',
                'Nested/third.js',
                'Nested/second.js',
                'first.js',
            ],
            external: ['alpha', 'beta', 'gamma/sub', 'zeta'],
        });
    });

    it('should skip relative specifiers that resolve to nothing', () => {
        const root = emitted({
            'index.js': "import './missing.js';\nimport '../outside.js';\nimport 'kept';",
        });

        expect(closureOf(path.join(root, 'index.js'), root)).toEqual({
            files: ['index.js'],
            external: ['kept'],
        });
    });

    it('should resolve a relative import of a directory to its index file', () => {
        const root = emitted({
            'index.js': "import './Nested';\nimport './Types';",
            'Nested/index.js': "import 'nested-external';",
            'Types/index.d.ts': "import 'types-external';",
        });

        expect(closureOf(path.join(root, 'index.js'), root)).toEqual({
            files: ['index.js', 'Types/index.d.ts', 'Nested/index.js'],
            external: ['nested-external', 'types-external'],
        });
    });

    it('should skip a relative import of a directory that has no index file', () => {
        const root = emitted({ 'index.js': "import './Empty';", 'Empty/readme.txt': 'x' });

        expect(closureOf(path.join(root, 'index.js'), root)).toEqual({ files: ['index.js'], external: [] });
    });

    it('should report an absent entry as an empty closure', () => {
        const root = emitted({});

        expect(closureOf(path.join(root, 'index.js'), root)).toEqual({
            files: [],
            external: [],
        });
    });

    it('should report files relative to the given root even outside it', () => {
        const root = emitted({
            'esm/index.js': "import '../shared/util.js';",
            'shared/util.js': "import 'external';",
        });

        expect(
            closureOf(path.join(root, 'esm', 'index.js'), path.join(root, 'esm')),
        ).toEqual({
            files: ['index.js', '../shared/util.js'],
            external: ['external'],
        });
    });

    it('should follow declaration files through type-only imports', () => {
        const root = emitted({
            'index.d.ts': [
                "export type { Props } from './props.js';",
                "export declare const value: import('./value.js').Value;",
                "import type { Node } from 'host-types';",
            ].join('\n'),
            'props.js': "export * from 'props-package';",
            'value.js': '',
        });

        expect(closureOf(path.join(root, 'index.d.ts'), root)).toEqual({
            files: ['index.d.ts', 'value.js', 'props.js'],
            external: ['host-types', 'props-package'],
        });
    });

    it.each([
        [['Canvas/index.js'], true],
        [['Common/Button.js', 'PivotViewer/engine/store.js'], true],
        [['CanvasStyles/index.js'], false],
        [['CanvasStyles.js'], false],
        [['Common/Canvas/index.js'], false],
        [['Canvas'], false],
        [['PivotViewerStyles/index.js'], false],
        [[], false],
    ])(
        'should classify %j as touching a spatial directory: %s',
        (files: string[], expected: boolean) => {
            expect(closureTouchesSpatialDirectory(files)).toBe(expected);
        },
    );
});
