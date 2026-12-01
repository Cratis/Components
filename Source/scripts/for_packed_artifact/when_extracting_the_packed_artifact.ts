// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { extractPackedArtifact } from '../lib/packed-artifact.mjs';

let directory: string;
let destination: string;

const extract = (entries: Record<string, string>) =>
    extractPackedArtifact(new Map(Object.entries(entries).map(([name, content]) => [name, Buffer.from(content)])), destination);

const filesUnder = (folder: string): string[] =>
    readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)))
        .sort();

describe('when extracting the packed artifact', () => {
    beforeEach(() => {
        directory = mkdtempSync(path.join(os.tmpdir(), 'packed-artifact-extract-spec-'));
        destination = path.join(directory, 'components');
    });
    afterEach(() => rmSync(directory, { recursive: true, force: true }));

    it('should write every package entry below the destination, creating folders', () => {
        extract({
            'package/package.json': '{}',
            'package/dist/esm/index.js': 'index',
            'package/a/../b.js': 'normalized',
        });
        filesUnder(destination).should.deep.equal(['b.js', 'dist/esm/index.js', 'package.json']);
        readFileSync(path.join(destination, 'dist/esm/index.js'), 'utf8').should.equal('index');
        readFileSync(path.join(destination, 'b.js'), 'utf8').should.equal('normalized');
    });

    it('should skip entries outside the package folder and the package folder itself', () => {
        extract({ 'other/file.js': 'x', 'packages/file.js': 'x', 'package/': 'x', 'package/kept.js': 'kept' });
        filesUnder(destination).should.deep.equal(['kept.js']);
    });

    it('should create nothing when no entry belongs to the package', () => {
        extract({ 'other/file.js': 'x' });
        existsSync(destination).should.be.false;
    });

    it('should replace a file that is already there', () => {
        extract({ 'package/a.js': 'first' });
        extract({ 'package/a.js': 'second' });
        readFileSync(path.join(destination, 'a.js'), 'utf8').should.equal('second');
    });

    it.each([
        ['a parent traversal', 'package/../escaped.js'],
        ['a nested parent traversal', 'package/dist/../../escaped.js'],
        ['the destination itself', 'package/.'],
        ['an absolute path', 'package//tmp/escaped.js'],
        ['a sibling folder sharing the prefix', 'package/../components-sibling/escaped.js'],
    ])('should refuse %s', (_, name) => {
        (() => extract({ [name]: 'x' })).should.throw(`Unsafe archive path '${name}'.`);
        readdirSync(directory).should.deep.equal([]);
    });

    it('should have written the entries before an unsafe one and none after it', () => {
        (() => extract({ 'package/before.js': 'b', 'package/../escaped.js': 'x', 'package/after.js': 'a' }))
            .should.throw("Unsafe archive path 'package/../escaped.js'.");
        filesUnder(destination).should.deep.equal(['before.js']);
    });
});
