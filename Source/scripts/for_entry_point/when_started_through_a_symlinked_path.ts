// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'vitest';

const scriptsDirectory = path.resolve(import.meta.dirname, '..');
const temporaryRoots: string[] = [];

describe('when started through a symlinked path', () => {
    afterEach(() => {
        for (const root of temporaryRoots.splice(0)) rmSync(root, { recursive: true, force: true });
    });

    it('should still run the parts manifest verification', () => {
        const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'entry-point-')));
        temporaryRoots.push(root);
        const link = path.join(root, 'scripts');
        symlinkSync(scriptsDirectory, link);

        const { stdout, stderr } = spawnSync(process.execPath, [path.join(link, 'verify-parts-manifest.mjs')], { encoding: 'utf8' });

        (stdout + stderr).length.should.be.greaterThan(0);
    }, 60_000);
});
