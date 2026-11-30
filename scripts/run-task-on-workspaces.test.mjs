// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(repository, 'node_modules/.cache/cratis-components/workspace-runner-tests');
mkdirSync(output, { recursive: true });

const runFixture = async ({ command = 'ci', exitCode = 0, outputBytes = 0, missingExecutable = false, signal = undefined, manifestGenerationFails = false, nestedPublicPackage = false } = {}) => {
    const directory = mkdtempSync(path.join(output, 'case-'));
    try {
        copyFileSync(path.join(repository, 'run-task-on-workspaces.js'), path.join(directory, 'run-task-on-workspaces.js'));
        writeFileSync(path.join(directory, 'package.json'), JSON.stringify({ private: true, workspaces: ['first', 'second'] }));
        for (const name of ['first', 'second']) {
            mkdirSync(path.join(directory, name));
            writeFileSync(path.join(directory, name, 'package.json'), JSON.stringify({ name, version: '1.0.0', scripts: { ci: 'synthetic fixture' } }));
        }
        if (nestedPublicPackage) {
            mkdirSync(path.join(directory, 'first', 'nested'));
            writeFileSync(path.join(directory, 'first', 'nested', 'package.json'), JSON.stringify({ name: 'nested', version: '1.0.0' }));
        }
        mkdirSync(path.join(directory, 'scripts', 'lib'), { recursive: true });
        for (const script of ['publish-npm-release.mjs', 'lib/parse-npm-pack-result.mjs']) {
            copyFileSync(path.join(repository, 'scripts', script), path.join(directory, 'scripts', script));
        }
        writeFileSync(path.join(directory, 'fake-registry.mjs'), 'globalThis.fetch = async () => ({ status: 404 });\n');
        writeFileSync(path.join(directory, 'scripts', 'prepare-release-version.mjs'),
            `import fs from 'node:fs';\n` +
            `for (const name of ['first', 'second']) {\n` +
            `  const file = new URL('../' + name + '/package.json', import.meta.url);\n` +
            `  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));\n` +
            `  manifest.version = process.argv[2];\n` +
            `  fs.writeFileSync(file, JSON.stringify(manifest));\n` +
            `}\n` +
            `if (${manifestGenerationFails}) {\n` +
            `  fs.appendFileSync(new URL('../events', import.meta.url), 'manifest generation failed\\n');\n` +
            `  console.error('Manifest generation failed');\n` +
            `  process.exitCode = 1;\n` +
            `} else fs.appendFileSync(new URL('../events', import.meta.url), 'prepared and verified manifests\\n');\n`);
        const binaries = path.join(directory, 'bin');
        mkdirSync(binaries);
        if (!missingExecutable) {
            // Both names are synthetic local executables: no package manager or publication runs.
            const executable = `#!${process.execPath}\n` +
                "const fs = require('node:fs'); const path = require('node:path'); const { createHash } = require('node:crypto');\n" +
                "const [, binary, command, tarball] = process.argv;\n" +
                "let workspace = path.basename(process.cwd());\n" +
                "if (binary.endsWith('/npm') && command === 'pack') {\n" +
                "  const { name, version } = JSON.parse(fs.readFileSync('package.json'));\n" +
                "  const filename = name + '.tgz';\n" +
                "  fs.writeFileSync(path.join(process.argv[5], filename), name);\n" +
                "  console.log(JSON.stringify([{name, version, filename, integrity: 'sha512-' + createHash('sha512').update(name).digest('base64'), files: []}]));\n" +
                "  process.exit(0);\n" +
                "}\n" +
                "if (binary.endsWith('/npm') && command === 'publish') {\n" +
                "  workspace = fs.readFileSync(tarball, 'utf8');\n" +
                "  for (const name of ['first', 'second']) {\n" +
                "    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', name, 'package.json')));\n" +
                "    if (manifest.version !== '4.7.0') process.exit(9);\n" +
                "  }\n" +
                "  if (!process.argv.includes('--provenance') || !process.argv.includes('--access')) process.exit(9);\n" +
                "  fs.appendFileSync(path.join(__dirname, '..', 'events'), `published ${workspace}\\n`);\n" +
                "}\n" +
                `if (workspace === 'first') fs.writeSync(1, 'x'.repeat(${outputBytes}));\n` +
                "fs.writeSync(1, `\\n${workspace}: stdout complete\\n`);\n" +
                "fs.writeSync(2, `${workspace}: warning detail\\n`);\n" +
                `if (workspace === 'first' && ${JSON.stringify(signal)}) process.kill(process.pid, ${JSON.stringify(signal)});\n` +
                `process.exitCode = workspace === 'first' ? ${exitCode} : 0;\n`;
            for (const name of ['yarn', 'npm']) writeFileSync(path.join(binaries, name), executable, { mode: 0o755 });
        }
        const result = await new Promise((resolve, reject) => {
            const args = {
                'publish-version': ['4.7.0'],
                'pack-version': ['4.7.0', 'artifacts'],
            };
            const child = spawn(process.execPath, ['--import', './fake-registry.mjs', 'run-task-on-workspaces.js', command, ...(args[command] ?? [])], {
                cwd: directory,
                env: { ...process.env, PATH: binaries },
                stdio: ['ignore', 'pipe', 'pipe'],
                timeout: 10000,
            });
            let stdout = '';
            let stderr = '';
            child.stdout.on('data', (chunk) => { stdout += chunk; });
            child.stderr.on('data', (chunk) => { stderr += chunk; });
            child.on('error', reject);
            child.on('close', (code) => resolve({ code, stdout, stderr }));
        });
        const eventFile = path.join(directory, 'events');
        const artifactManifest = path.join(directory, 'artifacts', 'manifest.json');
        return {
            ...result,
            events: existsSync(eventFile) ? readFileSync(eventFile, 'utf8') : '',
            packed: existsSync(artifactManifest) ? JSON.parse(readFileSync(artifactManifest, 'utf8')) : [],
        };
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
};

test('publish-version prepares all versions before publishing', async () => {
    const result = await runFixture({ command: 'publish-version' });
    assert.equal(result.code, 0, result.stderr);
    assert.equal(result.events, 'prepared and verified manifests\npublished first\npublished second\n');
});

test('publish-version refuses a nested public package not bumped by release preparation', async () => {
    const result = await runFixture({ command: 'publish-version', nestedPublicPackage: true });
    assert.notEqual(result.code, 0);
    assert.match(result.stderr, /nested.*1\.0\.0.*4\.7\.0/u);
    assert.equal(result.events, 'prepared and verified manifests\n');
});

test('pack-version prepares and packs without publishing', async () => {
    const result = await runFixture({ command: 'pack-version' });
    assert.equal(result.code, 0, result.stderr);
    assert.equal(result.events, 'prepared and verified manifests\n');
    assert.deepEqual(result.packed.map(({ name, version }) => `${name}@${version}`), ['first@4.7.0', 'second@4.7.0']);
});

test('publish-version never publishes if manifest generation fails', async () => {
    const result = await runFixture({ command: 'publish-version', manifestGenerationFails: true });
    assert.notEqual(result.code, 0);
    assert.match(result.stderr, /Manifest generation failed/u);
    assert.equal(result.events, 'manifest generation failed\n');
});

for (const command of ['ci', 'publish-version']) {
    test(`${command} streams output larger than the default spawnSync buffer without truncation`, { timeout: 20000 }, async () => {
        const bytes = 2 * 1024 * 1024;
        const result = await runFixture({ command, outputBytes: bytes });
        assert.equal(result.code, 0, result.stderr.slice(-1000));
        assert.ok(result.stdout.includes('x'.repeat(bytes)));
        assert.ok(result.stdout.includes('first: stdout complete'));
        assert.ok(result.stdout.includes('second: stdout complete'));
        assert.ok(result.stderr.includes('first: warning detail'));
        assert.ok(result.stderr.includes('second: warning detail'));
    });

    test(`${command} retains failure attribution and both output streams, then stops`, { timeout: 20000 }, async () => {
        const result = await runFixture({ command, outputBytes: 256 * 1024, exitCode: 7 });
        assert.notEqual(result.code, 0);
        assert.ok(result.stdout.includes('first: stdout complete'));
        assert.ok(result.stderr.includes('first: warning detail'));
        assert.match(result.stdout + result.stderr, /(?:running task 'ci' on|publishing) workspace 'first'/u);
        assert.ok(!result.stdout.includes('second: stdout complete'));
    });

    test(`${command} reports signal termination and does not continue`, { timeout: 20000 }, async () => {
        const result = await runFixture({ command, signal: 'SIGTERM' });
        assert.notEqual(result.code, 0);
        assert.match(result.stderr, /Terminated by SIGTERM/u);
        assert.ok(!result.stdout.includes('second: stdout complete'));
    });

    test(`${command} reports a missing executable instead of claiming success`, { timeout: 20000 }, async () => {
        const result = await runFixture({ command, missingExecutable: true });
        assert.notEqual(result.code, 0);
        assert.match(result.stderr, /ENOENT/u);
    });
}
