// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { existsSync } from 'fs';
import { join } from 'path';

/** Whether a string target ends with the given extension. */
const isStringEndingWith = (target, extension) =>
    typeof target === 'string' && target.endsWith(extension);

/** Whether an `exports` value is a conditional export object rather than a plain string target. */
const isConditionalExport = (value) => typeof value === 'object' && value !== null;

/** The `types` target of a JavaScript conditional export, or `undefined` for anything else. */
function javaScriptTypesTarget(value) {
    if (!isConditionalExport(value)) return undefined;
    if (!isStringEndingWith(value.import, '.js')) return undefined;
    return isStringEndingWith(value.types, '.d.ts') ? value.types : undefined;
}

/** The source file (`.tsx` or `.ts`) a subpath's `types` target was compiled from. */
function sourceEntryFor(subpath, typesTarget, sourceDir) {
    const stem = typesTarget
        .replace(/^\.\//, '')
        .replace(/^dist\/esm\//, '')
        .replace(/\.d\.ts$/, '');
    const candidate = ['.tsx', '.ts']
        .map((ext) => `${stem}${ext}`)
        .find((file) => existsSync(join(sourceDir, file)));
    if (!candidate) {
        throw new Error(
            `No source entry found for exports subpath '${subpath}' (looked for ` +
                `${stem}.tsx / ${stem}.ts under ${sourceDir}).`,
        );
    }
    return candidate;
}

/**
 * Derives one Rollup entry point per JavaScript `exports` map subpath instead of the
 * single package-root `index.ts`.
 *
 * Why this exists: with `preserveModules: true`, Rollup emits one output file per
 * *reachable* source module - reachable meaning "in the import graph of a declared
 * entry point", not "present under `Source/`". A single `index.ts` entry only ever
 * worked because the root barrel used to `import * as X from './X'` every namespace,
 * making every subpath transitively reachable from that one file. The setup-only root
 * (Cratis/Components root architecture) intentionally stops doing that - `index.ts` now
 * imports only the provider/config surface - so every subpath the package promises in
 * `exports` (`./Canvas`, `./CommandDialog`, `./DataPage`, ...) needs its own explicit
 * entry point or its `dist/esm/<Subpath>/index.js` would silently stop being emitted.
 *
 * Each subpath's `types` target (`./dist/esm/Canvas/index.d.ts`) is mapped back to the
 * source file it was compiled from (`Canvas/index.tsx` or `Canvas/index.ts`) the same
 * way `Source/scripts/verify-api-docs.mjs`'s `resolveBarrelsFromExports` does, so the
 * two stay in lockstep without sharing a runtime dependency. CSS/JSON asset entries and
 * duplicate targets (`./CommandForm/fields` aliases `./CommandForm`'s own file) are
 * skipped/deduplicated - Rollup only needs one entry per distinct source module.
 */
export function entryPointsFromExports(pkg, sourceDir) {
    const entries = new Set();
    for (const [subpath, value] of Object.entries(pkg.exports ?? {})) {
        if (subpath === './package.json') continue;
        const typesTarget = javaScriptTypesTarget(value);
        if (typesTarget) entries.add(sourceEntryFor(subpath, typesTarget, sourceDir));
    }
    if (entries.size === 0) {
        throw new Error(
            `No JavaScript entry points resolved from ${pkg.name}'s exports map.`,
        );
    }
    return [...entries];
}
