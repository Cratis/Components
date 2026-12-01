// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { packArtifact } from '../lib/packed-artifact.mjs';
import { fakeYarn, type FakeYarnBehavior } from './given/a_fake_yarn';
import { writeArchive } from './given/a_tar_archive';

let directory: string;
let packageDir: string;
let scratchRoot: string;
let originalPath: string | undefined;

const failureOf = (action: () => unknown) => {
    try {
        action();
    } catch (error) {
        return (error as Error).message;
    }
    throw new Error('Expected the action to fail.');
};

const withYarn = (behavior: FakeYarnBehavior) => {
    const yarn = fakeYarn(directory, behavior);
    process.env.PATH = `${yarn.bin}${path.delimiter}${originalPath}`;
    return yarn;
};

describe('when packing the artifact', () => {
    beforeEach(() => {
        directory = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'packed-artifact-pack-spec-')));
        packageDir = path.join(directory, 'package');
        scratchRoot = path.join(directory, 'scratch');
        mkdirSync(packageDir);
        mkdirSync(scratchRoot);
        originalPath = process.env.PATH;
    });
    afterEach(() => {
        process.env.PATH = originalPath;
        rmSync(directory, { recursive: true, force: true });
    });

    it('should run yarn pack in the package folder and read the tarball it wrote into the scratch folder', () => {
        const archive = writeArchive(directory, [{ name: 'package/package.json', content: '{}' }]);
        const yarn = withYarn({ kind: 'pack', archive });
        const tgzPath = path.join(scratchRoot, 'cratis-components.tgz');

        const { tgzPath: packed, entries } = packArtifact(packageDir, scratchRoot);

        yarn.invocation().should.deep.equal({ cwd: packageDir, args: ['pack', '--out', tgzPath] });
        packed.should.equal(tgzPath);
        [...entries].map(([name, content]) => [name, content.toString('utf8')]).should.deep.equal([['package/package.json', '{}']]);
    });

    it('should report the error output when yarn pack fails', () => {
        withYarn({ kind: 'fail', stdout: 'progress', stderr: 'broken manifest', status: 3 });
        failureOf(() => packArtifact(packageDir, scratchRoot)).should.equal('`yarn pack` failed:\nbroken manifest');
    });

    it('should report the standard output when yarn pack fails silently on the error stream', () => {
        withYarn({ kind: 'fail', stdout: 'progress', stderr: '', status: 1 });
        failureOf(() => packArtifact(packageDir, scratchRoot)).should.equal('`yarn pack` failed:\nprogress');
    });

    it('should report undefined output when yarn cannot be started', () => {
        process.env.PATH = path.join(directory, 'empty');
        failureOf(() => packArtifact(packageDir, scratchRoot)).should.equal('`yarn pack` failed:\nundefined');
    });

    it('should fail when yarn pack succeeds without writing the tarball', () => {
        withYarn({ kind: 'produce-nothing' });
        const tgzPath = path.join(scratchRoot, 'cratis-components.tgz');
        failureOf(() => packArtifact(packageDir, scratchRoot)).should.equal(`\`yarn pack\` did not produce ${tgzPath}.`);
    });
});
