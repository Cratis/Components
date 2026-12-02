// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'vitest';

const scriptsDirectory = path.resolve(import.meta.dirname, '..');
const typescriptPackage = path.resolve(import.meta.dirname, '../../../node_modules/typescript');
const roots: string[] = [];

/**
 * Runs a copy of the report script in a throwaway package with a fake `npm` that, like the real one,
 * only explains a failure when it is not asked to be silent.
 */
const reportWith = (npmFailure: string) => {
    const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'report-api-compatibility-spec-')));
    roots.push(root);
    mkdirSync(path.join(root, 'scripts/lib'), { recursive: true });
    mkdirSync(path.join(root, 'node_modules'));
    symlinkSync(typescriptPackage, path.join(root, 'node_modules/typescript'));
    writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: '@fixture/pkg', exports: {} }));
    for (const file of ['report-api-compatibility.mjs', 'lib/api-surface.mjs', 'lib/star-exports.mjs']) {
        copyFileSync(path.join(scriptsDirectory, file), path.join(root, 'scripts', file));
    }
    const bin = path.join(root, 'bin');
    mkdirSync(bin);
    writeFileSync(path.join(bin, 'npm'), `#!/bin/sh\nfor argument in "$@"; do [ "$argument" = "--silent" ] && exit 1; done\necho '${npmFailure}' >&2\nexit 1\n`);
    chmodSync(path.join(bin, 'npm'), 0o755);
    const { status, stdout } = spawnSync(process.execPath, [path.join(root, 'scripts/report-api-compatibility.mjs'), '1.2.3'], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
    });
    return { status, stdout };
};

describe('when reporting api compatibility', () => {
    afterEach(() => {
        for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
    });

    it('should say the version is not published when the registry has no such version', () => {
        const { status, stdout } = reportWith('npm error code E404');

        status!.should.equal(0);
        stdout.should.contain('@cratis/components@1.2.3 is not published yet');
    });

    it('should say why the baseline could not be downloaded for any other failure', () => {
        const { status, stdout } = reportWith('npm error network offline');

        status!.should.equal(0);
        stdout.should.contain('could not be downloaded: npm error network offline');
    });
});
