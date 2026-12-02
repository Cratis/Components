// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const rootInputs = [
    'package.json',
    'yarn.lock',
    '.yarnrc.yml',
    'tsconfig.json',
    'rollup.config.mjs',
    'scripts/run-typescript.mjs',
    'scripts/prepare-core.mjs',
];
const dist = 'Source/dist';
const requiredOutputs = [
    `${dist}/esm/index.js`,
    `${dist}/esm/index.d.ts`,
    `${dist}/esm/styles.css`,
    `${dist}/esm/package.json`,
    `${dist}/esm/tsconfig.tsbuildinfo`,
];
const stampPath = 'Source/node_modules/.cache/cratis-components/prepare-stamp.json';

function* filesUnder(root, directory, exclude = () => false) {
    for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
        const file = `${directory}/${entry.name}`;
        if (exclude(file, entry.name)) continue;
        if (entry.isDirectory()) yield* filesUnder(root, file, exclude);
        else if (entry.isFile()) yield file;
        else throw new Error(`Cannot fingerprint non-regular file '${file}'`);
    }
}

function hashInputs(root) {
    try {
        const files = [
            ...rootInputs,
            ...filesUnder(root, '.yarn/releases'),
            ...filesUnder(root, 'scripts/lib'),
            ...filesUnder(root, 'Source', (file, name) => file === dist || name === 'node_modules'),
        ].sort();
        const hash = createHash('sha256');
        hash.update(JSON.stringify([
            process.version,
            process.env.CRATIS_TYPESCRIPT_VERSION ?? '7',
            process.env.NODE_ENV,
            process.env.BROWSERSLIST,
            process.env.BROWSERSLIST_ENV,
        ]));
        for (const file of files) {
            const content = readFileSync(join(root, file));
            hash.update(JSON.stringify([file, content.length])).update(content);
        }
        return hash.digest('hex');
    } catch {
        // An incomplete scan must never authorize a cache hit.
        return undefined;
    }
}

function fingerprintOutputs(root) {
    try {
        const files = new Set([...filesUnder(root, dist)].sort());
        if (!requiredOutputs.every((file) => files.has(file))) return undefined;
        const hash = createHash('sha256');
        for (const file of files) {
            const { size, mtimeMs } = statSync(join(root, file));
            hash.update(JSON.stringify([file, size, mtimeMs]));
        }
        return hash.digest('hex');
    } catch {
        return undefined;
    }
}

function readStamp(file) {
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    } catch {
        return undefined;
    }
}

function rebuildReason(root, stampFile, inputs, force) {
    if (force) return '--force';
    if (!inputs) return 'inputs could not be fingerprinted';
    const stamp = readStamp(stampFile);
    if (!stamp?.inputs || !stamp.outputs) return 'missing or invalid stamp';
    if (stamp.inputs !== inputs) return 'inputs changed';
    const outputs = fingerprintOutputs(root);
    if (!outputs) return 'outputs missing or unreadable';
    if (stamp.outputs !== outputs) return 'outputs changed';
    return undefined;
}

function refreshStamp(root, stampFile, inputs) {
    // Don't record new inputs against an older build if edits landed during prepare.
    if (!inputs || hashInputs(root) !== inputs) return false;
    const outputs = fingerprintOutputs(root);
    if (!outputs) return false;
    try {
        mkdirSync(dirname(stampFile), { recursive: true });
        writeFileSync(stampFile, JSON.stringify({ inputs, outputs }));
        return true;
    } catch {
        return false;
    }
}

export function prepareCore({ root, run, ci, force }) {
    // CI runs exactly the original prepare command, with no dependency on local cache state.
    if (ci && ci !== 'false') {
        run('prepare');
        return 'rebuilt (CI)';
    }

    // Include the actual generated parts file, even when invoked outside the root build.
    run('generate-parts');
    const stampFile = join(root, stampPath);
    const inputs = hashInputs(root);
    const reason = rebuildReason(root, stampFile, inputs, force);
    if (!reason) return 'skipped (inputs and outputs unchanged)';

    run('prepare');
    const refreshed = refreshStamp(root, stampFile, inputs);
    return `rebuilt (${reason}${refreshed ? '' : '; stamp not refreshed'})`;
}
