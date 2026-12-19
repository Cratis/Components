// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/**
 * Run inside a packed consumer that does not install tsyringe explicitly. tsyringe is an
 * optional peer of Components: Components never imports it, and Arc React brings it as its
 * own dependency.
 *
 * reflect-metadata is a required peer today, so by default (EXPECT_REFLECT_METADATA=present) it
 * must be installed. The next major makes it an optional peer (#366). EXPECT_REFLECT_METADATA=absent
 * previews that: reflect-metadata must not be installed anywhere in the consumer's graph, and the
 * same imports and server render must still work.
 */
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const resolveIfPresent = (specifier, resolver) => {
    try {
        return resolver.resolve(specifier);
    } catch (error) {
        if (error?.code === 'MODULE_NOT_FOUND' || error?.code === 'ERR_MODULE_NOT_FOUND') return undefined;
        throw error;
    }
};
const resolveModuleIfPresent = (specifier) => {
    try {
        return import.meta.resolve(specifier);
    } catch (error) {
        if (error?.code === 'ERR_MODULE_NOT_FOUND') return undefined;
        throw error;
    }
};

// Finds an installed reflect-metadata anywhere under the consumer's node_modules, including nested,
// pnpm-store, linked and aliased installs (`"alias": "npm:reflect-metadata@..."`): every directory is
// matched by the name in its package.json, not by its folder name. Linked directories are followed
// once, by real path. Only paths that vanish or are not directories are skipped; any other read
// error fails the probe rather than passing it. Yarn Plug'n'Play has no node_modules; resolution
// covers it instead.
const isMissing = (error) => error?.code === 'ENOENT' || error?.code === 'ENOTDIR';
const readPackageName = (directory) => {
    try {
        return JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8'))?.name;
    } catch (error) {
        if (isMissing(error) || error instanceof SyntaxError) return undefined;
        throw error;
    }
};
const findInstalledReflectMetadata = (directory, seen = new Set()) => {
    let real;
    let entries;
    try {
        real = realpathSync(directory);
        if (seen.has(real)) return undefined;
        seen.add(real);
        entries = readdirSync(real, { withFileTypes: true });
    } catch (error) {
        if (isMissing(error)) return undefined;
        throw error;
    }
    if (readPackageName(real) === 'reflect-metadata') return directory;
    for (const entry of entries) {
        if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
        const found = findInstalledReflectMetadata(path.join(directory, entry.name), seen);
        if (found) return found;
    }
    return undefined;
};

const consumerRequire = createRequire(import.meta.url);
const expectReflectMetadata = process.env.EXPECT_REFLECT_METADATA ?? 'present';
if (expectReflectMetadata === 'present') {
    if (!resolveIfPresent('reflect-metadata', consumerRequire)) {
        throw new Error('reflect-metadata is a required peer and must be installed in the consumer.');
    }
    console.log('required peer reflect-metadata is installed');
} else if (expectReflectMetadata === 'absent') {
    const consumer = path.dirname(fileURLToPath(import.meta.url));
    const resolvers = [['the consumer', consumerRequire]];
    for (const name of ['@cratis/components', '@cratis/arc', '@cratis/arc.react', '@cratis/fundamentals']) {
        const resolved = resolveModuleIfPresent(name);
        if (resolved) resolvers.push([name, createRequire(resolved)]);
    }
    for (const [owner, resolver] of resolvers) {
        if (resolveIfPresent('reflect-metadata', resolver)) {
            throw new Error(`reflect-metadata must not be installed, but it resolves from ${owner}.`);
        }
    }
    const installed = findInstalledReflectMetadata(path.join(consumer, 'node_modules'));
    if (installed) throw new Error(`reflect-metadata must not be installed, but it is at ${installed}.`);
    console.log('reflect-metadata is not installed anywhere in the consumer graph');
} else {
    throw new Error(`EXPECT_REFLECT_METADATA must be 'present' or 'absent', not '${expectReflectMetadata}'.`);
}

const root = await import('@cratis/components');
if (!root.CratisComponentsProvider) throw new Error('Root import did not export the provider.');
console.log('root import passed');
const display = await import('@cratis/components/Display');
if (!display.Badge) throw new Error('Non-Arc Display subpath failed.');
console.log('non-Arc Display import passed');

// tsyringe must resolve from Arc React, not from Components' optional peer declaration.
const arcReactRequire = createRequire(import.meta.resolve('@cratis/arc.react'));
if (!resolveIfPresent('tsyringe', arcReactRequire)) {
    throw new Error('Arc React did not bring tsyringe as its own dependency.');
}
console.log('Arc React resolves its own tsyringe dependency');

// The opt-in GuidField may use only Arc React exports the oldest supported peer has, so the
// CommandForm subpath must link on every Arc version this probe is installed with.
const commandForm = await import('@cratis/components/CommandForm');
if (!commandForm.AutoCommandForm || !commandForm.GuidField) {
    throw new Error('CommandForm subpath did not export AutoCommandForm and GuidField.');
}
console.log('CommandForm import passed, including the opt-in GuidField');

const dataTables = await import('@cratis/components/DataTables');
if (!dataTables.DataTableForQuery) throw new Error('Arc-backed DataTables import failed.');
const { QueryFor } = await import('@cratis/arc/queries');
class ExampleQuery extends QueryFor {
    constructor() { super(Object, true); }
    route = '/api/example';
    parameterDescriptors = [];
    requiredRequestParameters = [];
    defaultValue = [];
}
const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const markup = renderToStaticMarkup(createElement(dataTables.DataTableForQuery, {
    query: ExampleQuery,
    emptyMessage: 'No examples',
}));
if (!markup.includes('cratis-datatable__table')) {
    throw new Error('Arc-backed DataTables query did not render a table.');
}
console.log('Arc-backed DataTables query rendered without installing tsyringe explicitly');
