// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseNpmPackResult } from './lib/parse-npm-pack-result.mjs';

const registryUrl = 'https://registry.npmjs.org';
const manifestName = 'manifest.json';
const validTarballName = (name) => typeof name === 'string' && /^[\w.-]+\.tgz$/u.test(name);
const validPackageName = (name) => typeof name === 'string' && /^(?:@[\w.-]+\/)?[\w.-]+$/u.test(name);

function validateEntry(entry, version) {
    if (!validPackageName(entry?.name) || entry.version !== version) {
        throw new Error('Release manifest contains a package with an invalid name or version.');
    }
    if (!validTarballName(entry.file) || typeof entry.integrity !== 'string') {
        throw new Error(`Invalid tarball metadata for '${entry.name}@${version}'.`);
    }
}

function packWorkspace(directory, version, { name, location }) {
    console.log(`Packing workspace '${name}' as ${version}`);
    const result = spawnSync('npm', ['pack', '--json', '--pack-destination', directory], {
        cwd: location,
        stdio: ['ignore', 'pipe', 'inherit'],
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
    });
    if (result.status !== 0) {
        throw new Error(`Error packing workspace '${name}'. ${npmFailure(result).message}`);
    }
    const { filename, integrity, version: packedVersion } = parseNpmPackResult(result.stdout, name);
    const entry = { name, version: packedVersion, file: filename, integrity };
    validateEntry(entry, version);
    return entry;
}

export function packRelease(directory, version, workspaces) {
    if (workspaces.length === 0) throw new Error('There are no public workspaces to package.');
    mkdirSync(directory, { recursive: true });
    const manifest = workspaces.map((workspace) => packWorkspace(directory, version, workspace));
    writeFileSync(path.join(directory, manifestName), `${JSON.stringify(manifest, null, 4)}\n`, { flag: 'wx' });
}

export function decidePublication(expectedIntegrity, lookup) {
    if (lookup.status === 'missing') return 'publish';
    if (lookup.status === 'published') {
        if (lookup.integrity === expectedIntegrity) return 'skip';
        throw new Error('Registry integrity does not match the release artifact.');
    }
    throw new Error(`Registry lookup failed (${lookup.reason}).`);
}

const classifyRegistryResponse = async (response, { name, version }) => {
    if (response.status === 404) return { status: 'missing' };
    if (!response.ok) return { status: 'error', reason: `HTTP ${response.status}` };
    const details = await response.json();
    if (details?.name !== name || details.version !== version) {
        return { status: 'error', reason: 'unexpected package metadata' };
    }
    return { status: 'published', integrity: details.dist?.integrity };
};

export async function lookupRelease({ name, version }, request = fetch) {
    // A version-specific request avoids treating an existing version without dist.integrity as absent.
    const encodedName = name.replace('/', '%2f');
    try {
        const response = await request(`${registryUrl}/${encodedName}/${encodeURIComponent(version)}`, {
            redirect: 'error',
            signal: AbortSignal.timeout(30_000),
        });
        return await classifyRegistryResponse(response, { name, version });
    } catch {
        return { status: 'error', reason: 'unable to read the registry response' };
    }
}

function assertUniqueEntry(entry, names, files) {
    if (names.has(entry.name) || files.has(entry.file)) {
        throw new Error('Release manifest contains a duplicate package or tarball.');
    }
    names.add(entry.name);
    files.add(entry.file);
}

async function readRelease(directory, version) {
    const manifest = JSON.parse(readFileSync(path.join(directory, manifestName), 'utf8'));
    if (!Array.isArray(manifest) || manifest.length === 0) throw new Error('Release manifest is empty or invalid.');
    const names = new Set();
    const files = new Set();
    for (const entry of manifest) {
        validateEntry(entry, version);
        assertUniqueEntry(entry, names, files);
        await verifyTarball(directory, entry);
    }
    return manifest;
}

async function verifyTarball(directory, entry) {
    const hash = createHash('sha512');
    for await (const chunk of createReadStream(path.join(directory, entry.file))) hash.update(chunk);
    if (`sha512-${hash.digest('base64')}` !== entry.integrity) {
        throw new Error(`Release artifact integrity check failed for '${entry.name}@${entry.version}'.`);
    }
}

function npmFailure(result) {
    if (result.error) return result.error;
    if (result.signal) return new Error(`Terminated by ${result.signal}.`);
    return new Error(`npm exited with code ${result.status}.`);
}

function publishTarball(file) {
    const result = spawnSync('npm', ['publish', file, '--provenance', '--access', 'public', '--registry', registryUrl], {
        stdio: 'inherit',
    });
    if (result.status !== 0) throw npmFailure(result);
}

async function publishEntry(directory, entry, { lookup, publish }) {
    const decision = decidePublication(entry.integrity, await lookup(entry));
    if (decision === 'skip') {
        console.log(`Skipping '${entry.name}@${entry.version}': the registry already has the same artifact.`);
        return;
    }
    console.log(`Publishing workspace '${entry.name}' as ${entry.version}`);
    await publish(path.resolve(directory, entry.file));
}

export async function publishRelease(directory, version, { lookup = lookupRelease, publish = publishTarball } = {}) {
    const manifest = await readRelease(directory, version);
    for (const entry of manifest) {
        try {
            await publishEntry(directory, entry, { lookup, publish });
        } catch (error) {
            throw new Error(`Error publishing workspace '${entry.name}' at ${entry.version}. Publication stopped. ${error.message}`, { cause: error });
        }
    }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    const [version, directory] = process.argv.slice(2);
    try {
        if (!version || !directory) throw new Error('Usage: publish-npm-release <version> <artifact directory>');
        await publishRelease(directory, version);
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
