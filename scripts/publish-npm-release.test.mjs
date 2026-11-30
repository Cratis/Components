// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { decidePublication, lookupRelease, publishRelease } from './publish-npm-release.mjs';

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
