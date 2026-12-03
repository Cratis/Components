// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import json from '@rollup/plugin-json';
import typescript from '@rollup/plugin-typescript';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import peerDepsExternal from 'rollup-plugin-peer-deps-external';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { entryPointsFromExports } from './scripts/lib/rollup-entry-points.mjs';
import {
    fixRelativeEsmSpecifiers,
    rewrittenSourceMapsManifest,
} from './scripts/lib/rollup-esm-specifiers.mjs';
import { bundleStyles } from './scripts/lib/rollup-styles.mjs';

export { entryPointsFromExports } from './scripts/lib/rollup-entry-points.mjs';
export {
    fixRelativeEsmSpecifiers,
    readRewrittenSourceMaps,
    rewrittenSourceMapsManifest,
} from './scripts/lib/rollup-esm-specifiers.mjs';

/**
 * Rollup plugin to generate the package.json in the ESM output directory,
 * marking it as an ES module. The package ships a single ESM build.
 */
function generatePackageJson(esmPath) {
    return {
        name: 'generate-package-json',
        buildEnd() {
            const esmDir = esmPath;
            mkdirSync(esmDir, { recursive: true });
            writeFileSync(
                join(esmDir, 'package.json'),
                JSON.stringify({ type: 'module' }, null, 2),
                'utf-8',
            );

            console.log('✓ Generated package.json for ESM output');
        },
    };
}

export function rollup(esmPath, tsconfigPath, pkg) {
    const sourceDir = dirname(tsconfigPath);
    return {
        input: entryPointsFromExports(pkg, sourceDir),

        output: [
            {
                dir: esmPath,
                format: 'es',
                exports: 'named',
                sourcemap: true,
                preserveModules: true,
                preserveModulesRoot: '.',
            },
        ],
        external: [
            ...Object.keys(pkg.dependencies || {}),
            ...Object.keys(pkg.peerDependencies || {}),
            /^@cratis\/components/,
            /^@cratis\/arc/,
            /^react-aria(?:-components)?(?:\/|$)/,
            /^react-stately(?:\/|$)/,
            /^@internationalized\/date(?:\/|$)/,
            /^react-icons\//,
            /\.css$/,
            'react',
            'react-dom',
        ],
        plugins: [
            peerDepsExternal(),
            json(),
            nodeResolve({
                extensions: ['.mjs', '.js', '.json', '.node', '.ts', '.tsx'],
            }),
            typescript({
                tsconfig: false,
                exclude: [
                    'node_modules',
                    '../node_modules',
                    '**/for_*/**/*',
                    '**/when_*/**/*',
                ],
                compilerOptions: {
                    target: 'ES2022',
                    module: 'ESNext',
                    moduleResolution: 'bundler',
                    jsx: 'react-jsx',
                    sourceMap: true,
                    importHelpers: false,
                    noCheck: true,
                    declaration: false,
                    declarationMap: false,
                    composite: false,
                    // This pass produces the actual shipped runtime JS (it overwrites the
                    // `.js` files `tsc -b` wrote, in place). Declaration emit is off here, so
                    // stripping comments only affects runtime bytes, never the published
                    // `.d.ts` - those come from the earlier `tsc -b` pass, which intentionally
                    // keeps comments (root tsconfig.json) so TSDoc reaches consumers.
                    removeComments: true,
                },
            }),
            generatePackageJson(esmPath),
            // After `fix-relative-esm-specifiers`: the per-area stylesheets are derived from the
            // emitted JavaScript graph, which is only walkable once its directory imports have
            // been rewritten to real files.
            fixRelativeEsmSpecifiers(
                esmPath,
                rewrittenSourceMapsManifest(sourceDir),
            ),
            bundleStyles(sourceDir, esmPath, pkg),
        ],
    };
}
