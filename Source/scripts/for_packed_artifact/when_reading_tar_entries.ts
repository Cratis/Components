// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { readTarEntries } from '../lib/packed-artifact.mjs';
import { paxRecord, tarBlock, writeArchive, type TarRecord } from './given/a_tar_archive';

let directory: string;

const entriesOf = (records: TarRecord[], trailer?: Buffer<ArrayBuffer>) =>
    [...(readTarEntries(writeArchive(directory, records, trailer)) as Map<string, Buffer>)]
        .map(([name, content]) => [name, content.toString('utf8')]);

describe('when reading tar entries', () => {
    beforeEach(() => {
        directory = mkdtempSync(path.join(os.tmpdir(), 'packed-artifact-spec-'));
    });
    afterEach(() => rmSync(directory, { recursive: true, force: true }));

    it('should read every regular file in archive order', () =>
        entriesOf([
            { name: 'package/package.json', content: '{}' },
            { name: 'package/legacy.js', type: '\0', content: 'legacy' },
            { name: 'package/big.js', content: 'x'.repeat(600) },
            { name: 'package/empty.js' },
        ]).should.deep.equal([
            ['package/package.json', '{}'],
            ['package/legacy.js', 'legacy'],
            ['package/big.js', 'x'.repeat(600)],
            ['package/empty.js', ''],
        ]));

    it('should skip directories, links and nameless entries', () =>
        entriesOf([
            { name: 'package/', type: '5' },
            { name: 'package/link.js', type: '2' },
            { name: 'package/hard.js', type: '1' },
            { name: '', content: 'nameless' },
            { name: 'package/kept.js', content: 'kept' },
        ]).should.deep.equal([['package/kept.js', 'kept']]));

    it('should join the ustar prefix and name', () =>
        entriesOf([{ prefix: 'package/deep/folder', name: 'file.js', content: 'deep' }])
            .should.deep.equal([['package/deep/folder/file.js', 'deep']]));

    it('should read the whole 155 byte ustar prefix', () =>
        entriesOf([{ prefix: `package/${'p'.repeat(147)}`, name: 'file.js', content: 'deep' }])
            .should.deep.equal([[`package/${'p'.repeat(147)}/file.js`, 'deep']]));

    it('should name only the next entry from a long name record', () =>
        entriesOf([
            { name: '././@LongLink', type: 'L', content: 'package/a/very/long/name.js\0' },
            { name: 'package/short.js', content: 'long' },
            { name: 'package/next.js', content: 'next' },
        ]).should.deep.equal([
            ['package/a/very/long/name.js', 'long'],
            ['package/next.js', 'next'],
        ]));

    it('should prefer a PAX path over a long name and the header name, for the next entry only', () =>
        entriesOf([
            { name: '././@LongLink', type: 'L', content: 'package/long.js' },
            { name: 'PaxHeader', type: 'x', content: paxRecord('mtime', '1') + paxRecord('path', 'package/päx.js') },
            { prefix: 'package', name: 'short.js', content: 'pax' },
            { name: 'package/next.js', content: 'next' },
        ]).should.deep.equal([
            ['package/päx.js', 'pax'],
            ['package/next.js', 'next'],
        ]));

    it('should prefer a PAX path over a long name that follows it', () =>
        entriesOf([
            { name: 'PaxHeader', type: 'x', content: paxRecord('path', 'package/pax.js') },
            { name: '././@LongLink', type: 'L', content: 'package/long.js' },
            { name: 'package/short.js', content: 'pax' },
        ]).should.deep.equal([['package/pax.js', 'pax']]));

    it('should keep a pending name across global headers and drop it at a skipped entry', () =>
        entriesOf([
            { name: 'PaxHeader', type: 'x', content: paxRecord('path', 'package/kept.js') },
            { name: 'GlobalHead', type: 'g', content: paxRecord('path', 'package/global.js') },
            { name: 'package/ignored.js', content: 'kept' },
            { name: '././@LongLink', type: 'L', content: 'package/lost.js' },
            { name: 'package/folder', type: '5' },
            { name: 'package/after.js', content: 'after' },
        ]).should.deep.equal([
            ['package/kept.js', 'kept'],
            ['package/after.js', 'after'],
        ]));

    it('should skip a PAX record without a value', () =>
        entriesOf([
            { name: 'PaxHeader', type: 'x', content: `${paxRecord('comment', 'x')}5 xx\n${paxRecord('path', 'package/pax.js')}` },
            { name: 'package/header.js', content: 'content' },
        ]).should.deep.equal([['package/pax.js', 'content']]));

    it.each([
        ['an unreadable length', `abc ${paxRecord('path', 'package/pax.js')}`],
        ['a zero length', `0 path=package/pax.js\n${paxRecord('path', 'package/pax.js')}`],
        ['no length separator', 'path=package/pax.js'],
    ])('should refuse a PAX header with %s', (_, pax) => {
        (() => entriesOf([
            { name: 'PaxHeader', type: 'x', content: pax },
            { name: 'package/header.js', content: 'content' },
        ])).should.throw(/Malformed PAX header record at byte \d+/);
    });

    it('should keep the last content of a repeated name at its first position', () =>
        entriesOf([
            { name: 'a', content: '1' },
            { name: 'b', content: '2' },
            { name: 'a', content: '3' },
        ]).should.deep.equal([['a', '3'], ['b', '2']]));

    it('should read sizes as octal, ignoring padding spaces', () =>
        entriesOf([{ name: 'a', content: 'x'.repeat(10), size: ' 12 \0' }]).should.deep.equal([['a', 'x'.repeat(10)]]));

    it('should read a missing size as empty', () =>
        entriesOf([{ name: 'a', size: '\0' }]).should.deep.equal([['a', '']]));

    it('should read a blank size as empty and carry on', () =>
        entriesOf([{ name: 'a', size: '    \0' }, { name: 'b', content: '2' }]).should.deep.equal([['a', ''], ['b', '2']]));

    it('should read a final header that ends the archive without a trailer', () =>
        entriesOf([{ name: 'a', content: '1' }, { name: 'b' }], Buffer.alloc(0)).should.deep.equal([['a', '1'], ['b', '']]));

    it('should stop at the first zero block', () =>
        entriesOf([{ name: 'a', content: '1' }], Buffer.concat([Buffer.alloc(512), tarBlock({ name: 'b', content: '2' })]))
            .should.deep.equal([['a', '1']]));

    it('should stop when less than a block remains', () =>
        entriesOf([{ name: 'a', content: '1' }], Buffer.from('trailing')).should.deep.equal([['a', '1']]));

    it('should refuse a file that is not gzip compressed', () => {
        const archivePath = path.join(directory, 'plain.tar');
        writeFileSync(archivePath, tarBlock({ name: 'a' }));
        (() => readTarEntries(archivePath)).should.throw('incorrect header check');
    });
});
