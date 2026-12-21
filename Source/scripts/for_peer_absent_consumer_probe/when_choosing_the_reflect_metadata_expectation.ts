// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, it } from 'vitest';

// The probe is copied into a consumer project on CI. Here each consumer holds only the probe and a
// hand-made node_modules, so the reflect-metadata check either refuses or lets the probe go on to
// import @cratis/components, which is not installed here.
const probe = path.join(import.meta.dirname, '..', 'lib', 'peer-absent-consumer-probe.mjs');
const root = mkdtempSync(path.join(tmpdir(), 'cratis-peer-absent-consumer-probe-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const installReflectMetadata = (directory: string) => {
    mkdirSync(directory, { recursive: true });
    writeFileSync(path.join(directory, 'package.json'), JSON.stringify({ name: 'reflect-metadata', main: 'index.js' }));
    writeFileSync(path.join(directory, 'index.js'), '');
};

const consumer = (name: string, install: (modules: string) => void = () => {}) => {
    const directory = path.join(root, name);
    mkdirSync(path.join(directory, 'node_modules'), { recursive: true });
    copyFileSync(probe, path.join(directory, 'verify-peers.mjs'));
    install(path.join(directory, 'node_modules'));
    return directory;
};

const run = (directory: string, expectation?: string) => {
    const env = { ...process.env };
    delete env.EXPECT_REFLECT_METADATA;
    if (expectation !== undefined) env.EXPECT_REFLECT_METADATA = expectation;
    const result = spawnSync(process.execPath, ['verify-peers.mjs'], { cwd: directory, env, encoding: 'utf8' });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

const passedTheReflectMetadataCheck = (result: ReturnType<typeof run>) =>
    result.status !== 0 && /Cannot find package '@cratis\/components'/.test(result.stderr);

describe('when choosing the reflect-metadata expectation', () => {
    const installed = consumer('installed', (modules) => installReflectMetadata(path.join(modules, 'reflect-metadata')));
    const missing = consumer('missing');

    it('should require reflect-metadata by default, as the current required peer', () => {
        run(missing).stderr.should.contain('reflect-metadata is a required peer');
        const result = run(installed);
        result.stdout.should.contain('required peer reflect-metadata is installed');
        passedTheReflectMetadataCheck(result).should.be.true;
    });

    it('should accept a consumer without reflect-metadata when it is expected to be absent', () => {
        const result = run(missing, 'absent');
        result.stdout.should.contain('reflect-metadata is not installed anywhere in the consumer graph');
        passedTheReflectMetadataCheck(result).should.be.true;
    });

    it('should refuse reflect-metadata anywhere in the graph when it is expected to be absent', () => {
        const nested = consumer('nested', (modules) =>
            installReflectMetadata(path.join(modules, '@cratis', 'arc', 'node_modules', 'reflect-metadata')));
        const pnpmStore = consumer('pnpm-store', (modules) =>
            installReflectMetadata(path.join(modules, '.pnpm', 'reflect-metadata@0.2.2', 'node_modules', 'reflect-metadata')));
        run(installed, 'absent').stderr.should.contain('reflect-metadata must not be installed, but it resolves from the consumer');
        run(nested, 'absent').stderr.should.contain('reflect-metadata must not be installed, but it is at');
        run(pnpmStore, 'absent').stderr.should.contain('reflect-metadata must not be installed, but it is at');
    });

    it('should refuse an aliased or linked reflect-metadata when it is expected to be absent', () => {
        const aliased = consumer('aliased', (modules) =>
            installReflectMetadata(path.join(modules, '@cratis', 'arc', 'node_modules', 'metadata-alias')));
        const linkedTarget = path.join(root, 'linked-target');
        installReflectMetadata(path.join(linkedTarget, 'node_modules', 'reflect-metadata'));
        const linked = consumer('linked', (modules) => symlinkSync(linkedTarget, path.join(modules, 'linked-package'), 'dir'));
        run(aliased, 'absent').stderr.should.contain(`${path.join('node_modules', '@cratis', 'arc', 'node_modules', 'metadata-alias')}.`);
        run(linked, 'absent').stderr.should.contain('reflect-metadata must not be installed, but it is at');
    });

    it('should finish on a symlink cycle and an empty manifest without reflect-metadata when it is expected to be absent', () => {
        const cycle = consumer('cycle', (modules) => {
            mkdirSync(path.join(modules, 'package-a', 'node_modules'), { recursive: true });
            symlinkSync(modules, path.join(modules, 'package-a', 'node_modules', 'back-to-root'), 'dir');
            mkdirSync(path.join(modules, 'package-b'), { recursive: true });
            writeFileSync(path.join(modules, 'package-b', 'package.json'), 'null');
        });
        const result = run(cycle, 'absent');
        result.stdout.should.contain('reflect-metadata is not installed anywhere in the consumer graph');
        passedTheReflectMetadataCheck(result).should.be.true;
    });

    it('should refuse an unknown expectation', () => {
        run(installed, 'maybe').stderr.should.contain("EXPECT_REFLECT_METADATA must be 'present' or 'absent'");
    });
});
