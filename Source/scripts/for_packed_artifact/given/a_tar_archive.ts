// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

/** One header block and its data, as a tar writer lays them out. */
export type TarRecord = {
    name?: string;
    type?: string;
    prefix?: string;
    content?: string | Buffer;
    /** The raw size field, when it should not be the content length in octal. */
    size?: string;
};

/** The header block, data and padding a tar writer emits for one record. */
export const tarBlock = (record: TarRecord) => {
    const content = Buffer.from(record.content ?? '');
    const header = Buffer.alloc(512);
    header.write(record.name ?? '', 0, 100, 'utf8');
    header.write(record.size ?? `${content.length.toString(8).padStart(11, '0')}\0`, 124, 12, 'ascii');
    header.write(record.type ?? '0', 156, 1, 'ascii');
    header.write('ustar\u000000', 257, 8, 'ascii');
    header.write(record.prefix ?? '', 345, 155, 'utf8');
    const padding = Buffer.alloc((512 - (content.length % 512)) % 512);
    return Buffer.concat([header, content, padding]);
};

/** A PAX extended header record: `<length> <key>=<value>\n`, where the length counts itself. */
export const paxRecord = (key: string, value: string) => {
    const body = ` ${key}=${value}\n`;
    let length = Buffer.byteLength(body);
    while (`${length}`.length + Buffer.byteLength(body) !== length) length = `${length}`.length + Buffer.byteLength(body);
    return `${length}${body}`;
};

/** Gzips the given records, followed by the given trailer (two zero blocks by default), into `<directory>/<file>`. */
export const writeArchive = (directory: string, records: TarRecord[], trailer = Buffer.alloc(1024), file = 'archive.tgz') => {
    const archivePath = path.join(directory, file);
    writeFileSync(archivePath, gzipSync(Buffer.concat([...records.map(tarBlock), trailer])));
    return archivePath;
};
