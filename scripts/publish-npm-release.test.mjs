// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { decidePublication, lookupRelease, packRelease, publishRelease } from './publish-npm-release.mjs';

const integrityOf = (data) => `sha512-${createHash('sha512').update(data).digest('base64')}`;
const missing = { status: 'missing' };
const published = (integrity) => ({ status: 'published', integrity });
const registryError = { status: 'error', reason: 'HTTP 503' };
const integrity = integrityOf('example artifact');
const version = '4.7.0';

for (const [description, lookup, result] of [
    ['publishes an absent version', missing, 'publish'],
    ['skips a version with identical bytes', published(integrity), 'skip'],
    ['rejects a version with different bytes', published(integrityOf('other artifact'))],
    ['rejects a version with no registry integrity', published(undefined)],
    ['rejects a registry failure', registryError],
]) {
    test(description, () => {
        if (result) assert.equal(decidePublication(integrity, lookup), result);
        else assert.throws(() => decidePublication(integrity, lookup));
    });
}

const examplePackage = { name: '@example/adapter', version };
for (const [response, result] of [
    [new Response(null, { status: 404 }), missing],
    [new Response(null, { status: 503 }), registryError],
    [Response.json({ ...examplePackage, dist: { integrity } }), published(integrity)],
    [Response.json(examplePackage), published(undefined)],
    [Response.json({ ...examplePackage, version: '4.0.0' }), { status: 'error', reason: 'unexpected package metadata' }],
]) {
    test(`registry lookup classifies response as ${result.status} (HTTP ${response.status})`, async () => {
        const observed = await lookupRelease(examplePackage, async (url) => {
            assert.equal(url, `https://registry.npmjs.org/@example%2fadapter/${version}`);
            return response;
        });
        assert.deepEqual(observed, result);
    });
}

test('a failed transport is not interpreted as an absent version', async () => {
    const result = await lookupRelease(examplePackage, async () => { throw new Error('synthetic failure'); });
    assert.equal(result.status, 'error');
});

function releaseFixture(context) {
    const directory = mkdtempSync(path.join(os.tmpdir(), 'components-release-test-'));
    context.after(() => rmSync(directory, { recursive: true, force: true }));
    // Use non-alphabetical names to prove publication follows the manifest order.
    const manifest = ['core', 'adapter', 'renderer'].map((name) => {
        const file = `${name}.tgz`;
        writeFileSync(path.join(directory, file), name);
        return { name, version, file, integrity: integrityOf(name) };
    });
    writeFileSync(path.join(directory, 'manifest.json'), JSON.stringify(manifest));
    return { directory, manifest };
}

test('retry skips the matching package and publishes only the remaining tarballs in order', async (context) => {
    const { directory } = releaseFixture(context);
    const registry = new Map();
    const attempts = [];
    let failOnce = true;
    const lookup = ({ name }) => registry.has(name) ? published(registry.get(name)) : missing;
    const publish = (file) => {
        const name = path.basename(file, '.tgz');
        attempts.push(name);
        if (name === 'adapter' && failOnce) {
            failOnce = false;
            throw new Error('synthetic publication failure');
        }
        registry.set(name, integrityOf(name));
    };
    await assert.rejects(publishRelease(directory, version, { lookup, publish }));
    assert.deepEqual(attempts, ['core', 'adapter']);
    assert.deepEqual([...registry.keys()], ['core']);

    await publishRelease(directory, version, { lookup, publish });
    assert.deepEqual(attempts, ['core', 'adapter', 'adapter', 'renderer']);
    assert.deepEqual([...registry.keys()], ['core', 'adapter', 'renderer']);
});

for (const failure of [published(integrity), registryError]) {
    test(`stops before later lookups or uploads when the registry reports ${failure.status}`, async (context) => {
        const { directory } = releaseFixture(context);
        const lookedUp = [];
        const uploaded = [];
        await assert.rejects(publishRelease(directory, version, {
            lookup: ({ name }) => {
                lookedUp.push(name);
                return name === 'core' ? missing : failure;
            },
            publish: (file) => uploaded.push(path.basename(file)),
        }));
        assert.deepEqual(lookedUp, ['core', 'adapter']);
        assert.deepEqual(uploaded, ['core.tgz']);
    });
}

test('refuses to publish any package if a downloaded tarball fails its integrity check', async (context) => {
    const { directory, manifest } = releaseFixture(context);
    writeFileSync(path.join(directory, manifest.at(-1).file), 'altered bytes');
    let requests = 0;
    await assert.rejects(publishRelease(directory, version, {
        lookup: () => { requests++; return missing; },
        publish: () => { requests++; },
    }));
    assert.equal(requests, 0);
});

// Characterization of manifest validation, error wrapping, packing and the CLI.

const writeManifest = (context, entries, files = {}) => {
    const directory = mkdtempSync(path.join(os.tmpdir(), 'components-release-test-'));
    context.after(() => rmSync(directory, { recursive: true, force: true }));
    for (const [file, contents] of Object.entries(files)) writeFileSync(path.join(directory, file), contents);
    writeFileSync(path.join(directory, 'manifest.json'), JSON.stringify(entries));
    return directory;
};

const entryFor = (name, overrides = {}) => ({ name, version, file: `${name}.tgz`, integrity: integrityOf(name), ...overrides });

const unusedHooks = { lookup: () => assert.fail('lookup must not run'), publish: () => assert.fail('publish must not run') };

for (const [description, entries, message] of [
    ['an empty manifest', [], 'Release manifest is empty or invalid.'],
    ['a non-array manifest', {}, 'Release manifest is empty or invalid.'],
    ['an invalid package name', [entryFor('core', { name: 'bad name' })], 'Release manifest contains a package with an invalid name or version.'],
    ['a null entry', [null], 'Release manifest contains a package with an invalid name or version.'],
    ['a version mismatch', [entryFor('core', { version: '1.0.0' })], 'Release manifest contains a package with an invalid name or version.'],
    ['an unsafe tarball name', [entryFor('core', { file: '../core.tgz' })], `Invalid tarball metadata for 'core@${version}'.`],
    ['a non-tarball file', [entryFor('core', { file: 'core.zip' })], `Invalid tarball metadata for 'core@${version}'.`],
    ['non-string integrity', [entryFor('core', { integrity: 5 })], `Invalid tarball metadata for 'core@${version}'.`],
    ['a duplicate package', [entryFor('core'), entryFor('core', { file: 'other.tgz' })], 'Release manifest contains a duplicate package or tarball.'],
    ['a duplicate tarball', [entryFor('core'), entryFor('other', { file: 'core.tgz' })], 'Release manifest contains a duplicate package or tarball.'],
]) {
    test(`refuses a release manifest with ${description}`, async (context) => {
        const directory = writeManifest(context, entries, { 'core.tgz': 'core', 'other.tgz': 'other' });
        await assert.rejects(publishRelease(directory, version, unusedHooks), { message });
    });
}

test('scoped package names are accepted in a release manifest', async (context) => {
    const directory = writeManifest(context, [entryFor('@example/core', { file: 'example-core.tgz', integrity: integrityOf('x') })], { 'example-core.tgz': 'x' });
    const published = [];
    await publishRelease(directory, version, { lookup: () => missing, publish: (file) => published.push(path.basename(file)) });
    assert.deepEqual(published, ['example-core.tgz']);
});

test('an unreadable manifest rejects without publishing', async (context) => {
    const directory = mkdtempSync(path.join(os.tmpdir(), 'components-release-test-'));
    context.after(() => rmSync(directory, { recursive: true, force: true }));
    await assert.rejects(publishRelease(directory, version, unusedHooks), { code: 'ENOENT' });
});

test('publication failures name the workspace and stop with the cause', async (context) => {
    const { directory } = releaseFixture(context);
    await assert.rejects(
        publishRelease(directory, version, { lookup: () => registryError, publish: () => assert.fail('unreachable') }),
        { message: `Error publishing workspace 'core' at ${version}. Publication stopped. Registry lookup failed (HTTP 503).` },
    );
    await assert.rejects(
        publishRelease(directory, version, { lookup: () => published(integrityOf('other')), publish: () => assert.fail('unreachable') }),
        { message: `Error publishing workspace 'core' at ${version}. Publication stopped. Registry integrity does not match the release artifact.` },
    );
});

test('publishing resolves the tarball path and reports skip and publish decisions', async (context) => {
    const { directory } = releaseFixture(context);
    const logged = [];
    const original = console.log;
    console.log = (message) => logged.push(message);
    const paths = [];
    try {
        await publishRelease(directory, version, {
            lookup: ({ name }) => name === 'core' ? published(integrityOf('core')) : missing,
            publish: (file) => paths.push(file),
        });
    } finally {
        console.log = original;
    }
    assert.deepEqual(paths, [path.resolve(directory, 'adapter.tgz'), path.resolve(directory, 'renderer.tgz')]);
    assert.deepEqual(logged, [
        `Skipping 'core@${version}': the registry already has the same artifact.`,
        `Publishing workspace 'adapter' as ${version}`,
        `Publishing workspace 'renderer' as ${version}`,
    ]);
});

test('registry lookup requests a version-specific URL without redirects and tolerates malformed bodies', async () => {
    let options;
    const result = await lookupRelease({ name: 'plain', version }, async (url, init) => {
        options = init;
        assert.equal(url, `https://registry.npmjs.org/plain/${version}`);
        return new Response('not json', { status: 200 });
    });
    assert.equal(options.redirect, 'error');
    assert.deepEqual(result, { status: 'error', reason: 'unable to read the registry response' });
});

test('packing refuses an empty workspace list', () => {
    assert.throws(() => packRelease('unused', version, []), { message: 'There are no public workspaces to package.' });
});

const createPackableWorkspace = (root, name, packageVersion) => {
    const location = path.join(root, name);
    mkdirSync(location, { recursive: true });
    writeFileSync(path.join(location, 'package.json'), JSON.stringify({ name, version: packageVersion }));
    writeFileSync(path.join(location, 'index.js'), 'module.exports = 1;\n');
    return { name, location };
};

test('packing writes a manifest of packed archives and refuses to overwrite it', (context) => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'components-pack-test-'));
    context.after(() => rmSync(root, { recursive: true, force: true }));
    const workspace = createPackableWorkspace(root, 'packable', version);
    const output = path.join(root, 'out', 'nested');
    const original = console.log;
    const logged = [];
    console.log = (message) => logged.push(message);
    try {
        packRelease(output, version, [workspace]);
        const manifest = JSON.parse(readFileSync(path.join(output, 'manifest.json'), 'utf8'));
        assert.equal(manifest.length, 1);
        assert.deepEqual({ name: manifest[0].name, version: manifest[0].version, file: manifest[0].file }, { name: 'packable', version, file: `packable-${version}.tgz` });
        assert.match(manifest[0].integrity, /^sha512-/u);
        assert.equal(existsSync(path.join(output, manifest[0].file)), true);
        assert.equal(readFileSync(path.join(output, 'manifest.json'), 'utf8').endsWith('}\n]\n'), true);
        assert.deepEqual(logged, [`Packing workspace 'packable' as ${version}`]);
        assert.throws(() => packRelease(output, version, [workspace]), { code: 'EEXIST' });
    } finally {
        console.log = original;
    }
});

test('packing rejects a workspace whose packed version differs from the release version', (context) => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'components-pack-test-'));
    context.after(() => rmSync(root, { recursive: true, force: true }));
    const workspace = createPackableWorkspace(root, 'packable', '1.0.0');
    const original = console.log;
    console.log = () => {};
    try {
        assert.throws(() => packRelease(path.join(root, 'out'), version, [workspace]), {
            message: 'Release manifest contains a package with an invalid name or version.',
        });
    } finally {
        console.log = original;
    }
});

test('packing reports an npm failure for the workspace', (context) => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'components-pack-test-'));
    context.after(() => rmSync(root, { recursive: true, force: true }));
    const location = path.join(root, 'broken');
    mkdirSync(location);
    const original = console.log;
    console.log = () => {};
    try {
        assert.throws(() => packRelease(path.join(root, 'out'), version, [{ name: 'broken', location }]), (error) =>
            error.message.startsWith("Error packing workspace 'broken'. npm exited with code "));
    } finally {
        console.log = original;
    }
});

test('the command line reports usage and failures through the exit code', (context) => {
    const script = path.join(import.meta.dirname, 'publish-npm-release.mjs');
    const usage = spawnSync(process.execPath, [script, version], { encoding: 'utf8' });
    assert.equal(usage.status, 1);
    assert.equal(usage.stderr.trim(), 'Usage: publish-npm-release <version> <artifact directory>');
    const directory = writeManifest(context, []);
    const failed = spawnSync(process.execPath, [script, version, directory], { encoding: 'utf8' });
    assert.equal(failed.status, 1);
    assert.equal(failed.stderr.trim(), 'Release manifest is empty or invalid.');
});
