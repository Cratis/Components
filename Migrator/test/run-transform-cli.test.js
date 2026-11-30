// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import fs, { readFileSync as readSource, writeFileSync as writeOutput } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runTransformCli } from '../lib/runTransformCli.js';

vi.mock('node:fs', async (importOriginal) => {
    const original = await importOriginal();
    return {
        ...original,
        readFileSync: vi.fn(original.readFileSync),
        writeFileSync: vi.fn(original.writeFileSync),
    };
});

const {
    mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync,
    rmSync, statSync, symlinkSync, writeFileSync,
} = fs;
const temporaryDirectories = [];
const original = 'export const example = false;\n';
const rewritten = 'export const example = true;\n';

function createDirectory() {
    const directory = mkdtempSync(path.join(realpathSync(tmpdir()), 'cratis-transform-'));
    temporaryDirectories.push(directory);
    return directory;
}

function run(paths, transform = () => ({ text: rewritten, changed: true, diagnostics: [] })) {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    return runTransformCli(paths, {
        command: 'example-transform',
        description: 'Example transform.',
        transform,
    });
}

afterEach(() => {
    vi.restoreAllMocks();
    for (const directory of temporaryDirectories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});

describe('runTransformCli', () => {
    it.each(['symlink file', 'symlink ancestor', 'excluded file', 'excluded directory'])(
        'rejects a direct %s input without rewriting the target',
        (kind) => {
            const directory = createDirectory();
            const source = path.join(directory, 'src');
            const target = path.join(directory, kind.startsWith('excluded') ? 'dist' : 'outside');
            mkdirSync(source);
            mkdirSync(target);
            const originalFile = path.join(target, 'example.ts');
            writeFileSync(originalFile, original);
            const link = path.join(source, kind === 'symlink file' ? 'link.ts' : 'link');
            if (kind === 'symlink file') symlinkSync(originalFile, link, 'file');
            if (kind === 'symlink ancestor') symlinkSync(target, link, 'dir');
            const input = {
                'symlink file': link,
                'symlink ancestor': path.join(link, 'example.ts'),
                'excluded file': originalFile,
                'excluded directory': target,
            }[kind];

            expect(run([source, input])).toBe(1);
            expect(readFileSync(originalFile, 'utf8')).toBe(original);
        },
    );

    it('does not normalize an input through a regular file to its sibling', () => {
        const directory = createDirectory();
        const file = path.join(directory, 'example.ts');
        const peer = path.join(directory, 'peer.ts');
        writeFileSync(file, original);
        writeFileSync(peer, original);

        expect(run([`${file}${path.sep}..${path.sep}peer.ts`])).toBe(1);
        expect(readFileSync(peer, 'utf8')).toBe(original);
    });

    it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
        'does not normalize an input through a directory it cannot traverse', () => {
            const directory = createDirectory();
            const locked = path.join(directory, 'locked');
            const file = path.join(directory, 'example.ts');
            mkdirSync(locked);
            writeFileSync(file, original);
            fs.chmodSync(locked, 0o000);
            const transform = vi.fn(() => ({ text: rewritten, changed: true, diagnostics: [] }));
            try {
                expect(run([`${locked}${path.sep}..${path.sep}example.ts`], transform)).toBe(1);
            } finally {
                fs.chmodSync(locked, 0o700);
            }
            expect(transform).not.toHaveBeenCalled();
            expect(readFileSync(file, 'utf8')).toBe(original);
        });

    it('scans overlapping inputs once and skips discovered symlinks and excluded directories', () => {
        const directory = createDirectory();
        const source = path.join(directory, 'src');
        mkdirSync(path.join(source, 'dist'), { recursive: true });
        const file = path.join(source, 'example.ts');
        const excluded = path.join(source, 'dist', 'example.ts');
        const outside = path.join(directory, 'outside.ts');
        for (const input of [file, outside, excluded]) writeFileSync(input, original);
        symlinkSync(outside, path.join(source, 'link.ts'), 'file');
        const transform = vi.fn(() => ({ text: rewritten, changed: true, diagnostics: [] }));

        expect(run([source, file], transform)).toBe(0);
        expect(transform).toHaveBeenCalledTimes(1);
        expect(readFileSync(file, 'utf8')).toBe(rewritten);
        expect(readFileSync(excluded, 'utf8')).toBe(original);
        expect(readFileSync(outside, 'utf8')).toBe(original);
    });

    it('preserves the original after a partial write and removes the failed output', () => {
        const directory = createDirectory();
        const file = path.join(directory, 'example.ts');
        writeFileSync(file, original);
        vi.mocked(writeOutput).mockImplementationOnce((target) => {
            writeFileSync(target, 'partial output');
            throw new Error('planted write failure');
        });

        expect(run([file])).toBe(1);
        expect(readFileSync(file, 'utf8')).toBe(original);
        expect(readdirSync(directory)).toEqual(['example.ts']);
    });

    it('does not overwrite an edit made after the pre-rename content comparison was read', () => {
        const directory = createDirectory();
        const file = path.join(directory, 'example.ts');
        const concurrent = 'export const example = 12345;\n';
        writeFileSync(file, original);
        let sourceReads = 0;
        const sourceReader = vi.mocked(readSource);
        sourceReader.mockImplementation((...args) => {
            const contents = readFileSync(...args);
            if (args[0] === file && ++sourceReads === 2) writeFileSync(file, concurrent);
            return contents;
        });

        try {
            expect(run([file])).toBe(1);
            expect(readFileSync(file, 'utf8')).toBe(concurrent);
            expect(readdirSync(directory)).toEqual(['example.ts']);
        } finally {
            sourceReader.mockReset();
        }
    });

    it.skipIf(process.platform === 'win32')('preserves the source file mode after a rewrite', () => {
        const directory = createDirectory();
        const file = path.join(directory, 'example.ts');
        writeFileSync(file, original, { mode: 0o751 });
        const mode = statSync(file).mode;

        expect(run([file])).toBe(0);
        expect(readFileSync(file, 'utf8')).toBe(rewritten);
        expect(statSync(file).mode).toBe(mode);
    });

    it('should report a processing failure and continue without throwing', () => {
        const directory = createDirectory();
        const first = path.join(directory, 'first.ts');
        const second = path.join(directory, 'second.ts');
        writeFileSync(first, 'export const first = true;\n');
        writeFileSync(second, 'export const second = true;\n');
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        const visited = [];

        const exitCode = runTransformCli([first, second], {
            command: 'example-transform',
            description: 'Example transform.',
            transform: (file, text) => {
                visited.push(file);
                if (file === first) throw new Error('planted transform failure');
                return { text, changed: false, diagnostics: [] };
            },
        });

        expect(exitCode).toBe(1);
        expect(visited).toEqual([first, second]);
        expect(error).toHaveBeenCalledWith(
            `${first}: failed to process: planted transform failure`,
        );
        expect(log.mock.calls.at(-1)?.[0]).toContain('1 processing error(s)');
    });
});
