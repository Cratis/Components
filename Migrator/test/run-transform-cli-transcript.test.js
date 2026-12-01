// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { format } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { preflightCompatibility } from '../lib/compatibility.js';
import { runTransformCli } from '../lib/runTransformCli.js';

vi.mock('../lib/compatibility.js', async (importOriginal) => {
    const original = await importOriginal();
    return { ...original, preflightCompatibility: vi.fn(original.preflightCompatibility) };
});

const usage = [
    'Usage: example-transform [--check] [--package <name>] <path...>',
    '',
    'Example transform.',
    '',
    'Options:',
    '  --check           Report what would change without writing files; exits 1 if',
    '                    anything would change or manual review is required.',
    '  --package <name>  Components package name (default: @cratis/components).',
    '',
    '<path...> may be files or directories; directories are walked recursively for',
    '.js/.jsx/.mjs/.cjs/.ts/.tsx/.mts/.cts files, skipping node_modules,',
    'dist, .git, and .yarn.',
].join('\n');

const pending = 'export const value = false;\n';
const migrated = 'export const value = true;\n';
const settled = 'export const value = 1;\n';
const diagnosed = 'export const diagnose = false;\n';
const doubleDiagnosed = 'export const diagnose = 2;\n';
const failing = 'export const failure = "throw-error";\n';
const failingWithValue = 'export const failure = "throw-value";\n';

let directory;
let workingDirectory;

function defaultTransform(file, text) {
    if (text.includes('throw-error')) throw new Error('planted failure');
    if (text.includes('throw-value')) throw new PlantedValue();
    const diagnostics = [];
    if (text.includes('diagnose')) {
        diagnostics.push({ file: `reported/${file}`, line: 2, column: 5, message: 'Manual review required.' });
    }
    if (text.includes('diagnose = 2')) {
        diagnostics.push({ file, line: 7, column: 1, message: 'Second finding.' });
    }
    const next = text.replaceAll('false', 'true');
    return { text: next, changed: next !== text, diagnostics };
}

class PlantedValue {
    toString() {
        return 'planted value';
    }
}

function createTree(entries) {
    for (const [relative, content] of Object.entries(entries)) {
        const target = path.join(directory, relative);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        if (content === null) fs.mkdirSync(target, { recursive: true });
        else if (typeof content === 'string') fs.writeFileSync(target, content);
        else fs.symlinkSync(path.join(directory, content.link), target, content.type);
    }
}

function readTree(entries) {
    const result = {};
    for (const [relative, content] of Object.entries(entries)) {
        if (typeof content === 'string') result[relative] = fs.readFileSync(path.join(directory, relative), 'utf8');
    }
    return result;
}

function run(argv, transform = defaultTransform) {
    const transcript = [];
    const capture = (stream) => (...values) => {
        transcript.push(`${stream}| ${format(...values)}`.replaceAll(directory, '<dir>'));
    };
    const spies = [
        vi.spyOn(console, 'log').mockImplementation(capture('out')),
        vi.spyOn(console, 'warn').mockImplementation(capture('warn')),
        vi.spyOn(console, 'error').mockImplementation(capture('err')),
    ];
    const transformSpy = vi.fn(transform);
    try {
        const status = runTransformCli(argv, {
            command: 'example-transform',
            description: 'Example transform.',
            transform: transformSpy,
        });
        return { status, transcript, transformSpy };
    } finally {
        for (const spy of spies) spy.mockRestore();
    }
}

beforeEach(() => {
    directory = fs.mkdtempSync(path.join(fs.realpathSync(tmpdir()), 'cratis-transform-transcript-'));
    for (const packageName of ['@cratis/components', '@example/ui']) {
        const packageDirectory = path.join(directory, 'node_modules', ...packageName.split('/'));
        fs.mkdirSync(packageDirectory, { recursive: true });
        fs.writeFileSync(
            path.join(packageDirectory, 'package.json'),
            JSON.stringify({ name: packageName, version: '4.0.0', exports: { './package.json': './package.json' } }),
        );
    }
    workingDirectory = process.cwd();
    process.chdir(directory);
    vi.mocked(preflightCompatibility).mockClear();
});

afterEach(() => {
    process.chdir(workingDirectory);
    fs.rmSync(directory, { recursive: true, force: true });
});

const summary = (text) => `out| \n${text}`;

const argumentCases = [
    { name: 'long help', argv: ['--help'], status: 0, transcript: [`out| ${usage}`] },
    { name: 'short help', argv: ['-h'], status: 0, transcript: [`out| ${usage}`] },
    { name: 'help after paths', argv: ['a.ts', '--check', '--help'], status: 0, transcript: [`out| ${usage}`] },
    { name: 'help before an unknown option', argv: ['--help', '--bogus'], status: 0, transcript: [`out| ${usage}`] },
    { name: 'no arguments', argv: [], status: 1, transcript: [`out| ${usage}`] },
    { name: 'only options', argv: ['--check', '--package', '@example/ui'], status: 1, transcript: [`out| ${usage}`] },
    { name: 'package value swallowing check', argv: ['--package', '--check'], status: 1, transcript: [`out| ${usage}`] },
    { name: 'missing package value', argv: ['a.ts', '--package'], status: 1, transcript: ['err| --package requires a package name.'] },
    { name: 'empty package value', argv: ['--package', '', 'a.ts'], status: 1, transcript: ['err| --package requires a package name.'] },
    { name: 'unknown long option', argv: ['a.ts', '--chek'], status: 1, transcript: ['err| Unknown option: --chek'] },
    { name: 'unknown option before help', argv: ['--bogus', '--help'], status: 1, transcript: ['err| Unknown option: --bogus'] },
    { name: 'lone dash', argv: ['-'], status: 1, transcript: ['err| Unknown option: -'] },
    { name: 'double dash', argv: ['--', 'a.ts'], status: 1, transcript: ['err| Unknown option: --'] },
];

describe('runTransformCli argument handling', () => {
    it.each(argumentCases)('$name', ({ argv, status, transcript }) => {
        const result = run(argv);

        expect(result.status).toBe(status);
        expect(result.transcript).toEqual(transcript);
        expect(result.transformSpy).not.toHaveBeenCalled();
        expect(preflightCompatibility).not.toHaveBeenCalled();
    });
});

describe('runTransformCli compatibility preflight', () => {
    it('passes the default package name and continues to the scan', () => {
        createTree({ 'a.ts': settled });

        const result = run(['a.ts']);

        expect(preflightCompatibility).toHaveBeenCalledExactlyOnceWith({ packageName: '@cratis/components' });
        expect(result.status).toBe(0);
    });

    it('passes the last configured package name to the preflight and the transform', () => {
        createTree({ 'a.ts': pending });

        const result = run(['--package', '@example/missing', '--package', '@example/ui', 'a.ts']);

        expect(preflightCompatibility).toHaveBeenCalledExactlyOnceWith({ packageName: '@example/ui' });
        expect(result.transformSpy).toHaveBeenCalledExactlyOnceWith('a.ts', pending, { packageName: '@example/ui' });
        expect(result.status).toBe(0);
    });

    it('reports an unresolvable package without scanning', () => {
        const result = run(['--package', '@example/missing', 'missing.ts']);

        expect(result.status).toBe(1);
        expect(result.transcript).toHaveLength(1);
        expect(result.transcript[0]).toMatch(
            /^err\| Compatibility preflight failed: Could not resolve installed @example\/missing from '<dir>'\. Install a supported Components 3 or Components 4 package before running the codemod\. Cannot find module '@example\/missing\/package\.json'/u,
        );
        expect(result.transformSpy).not.toHaveBeenCalled();
    });

    it('reports a thrown non-error value without scanning', () => {
        vi.mocked(preflightCompatibility).mockImplementationOnce(() => {
            throw new PlantedValue();
        });

        const result = run(['missing.ts']);

        expect(result.status).toBe(1);
        expect(result.transcript).toEqual(['err| Compatibility preflight failed: planted value']);
    });

    it('reports a thrown error message without scanning', () => {
        vi.mocked(preflightCompatibility).mockImplementationOnce(() => {
            throw new Error('planted preflight failure');
        });

        const result = run(['missing.ts']);

        expect(result.status).toBe(1);
        expect(result.transcript).toEqual(['err| Compatibility preflight failed: planted preflight failure']);
    });
});

const scanFailureCases = [
    { name: 'empty path', tree: {}, argv: [''], message: 'Scan path must not be empty.' },
    { name: 'missing path', tree: {}, argv: ['missing.ts'], message: "ENOENT: no such file or directory, lstat 'missing.ts'" },
    { name: 'excluded directory', tree: { 'dist/a.ts': pending }, argv: ['dist'], message: 'dist: excluded scan path.' },
    { name: 'file below an excluded directory', tree: { 'src/.yarn/a.ts': pending }, argv: ['src/.yarn/a.ts'], message: 'src/.yarn/a.ts: excluded scan path.' },
    { name: 'symbolic link file', tree: { 'a.ts': pending, 'link.ts': { link: 'a.ts', type: 'file' } }, argv: ['link.ts'], message: 'link.ts: symbolic link inputs are not supported.' },
    { name: 'symbolic link ancestor', tree: { 'real/a.ts': pending, 'link': { link: 'real', type: 'dir' } }, argv: ['link/a.ts'], message: 'link/a.ts: symbolic link inputs are not supported.' },
    { name: 'later failing path', tree: { 'a.ts': pending }, argv: ['a.ts', 'missing.ts'], message: "ENOENT: no such file or directory, lstat 'missing.ts'" },
];

describe('runTransformCli scan failures', () => {
    it.each(scanFailureCases)('reports $name without transforming', ({ tree, argv, message }) => {
        createTree(tree);

        const result = run(argv);

        expect(result.status).toBe(1);
        expect(result.transcript).toEqual([`err| ${message}`]);
        expect(result.transformSpy).not.toHaveBeenCalled();
        expect(readTree(tree)).toEqual(readTreeExpectation(tree));
    });

    it('reports an input through a regular file as not traversable', () => {
        createTree({ 'a.ts': pending, 'b.ts': pending });

        const result = run(['a.ts/../b.ts']);

        expect(result.status).toBe(1);
        expect(result.transcript).toEqual(["err| ENOTDIR: not a directory, lstat 'a.ts/../b.ts'"]);
        expect(readTree({ 'b.ts': pending })).toEqual({ 'b.ts': pending });
    });
});

const processingCases = [
    {
        name: 'check mode with pending, settled and diagnosed files',
        tree: { 'pending.ts': pending, 'settled.ts': settled, 'diagnosed.ts': diagnosed },
        argv: ['--check', 'pending.ts', 'settled.ts', 'diagnosed.ts'],
        status: 1,
        transcript: [
            'out| would rewrite pending.ts',
            'warn| reported/diagnosed.ts:2:5: Manual review required.',
            'out| would rewrite diagnosed.ts',
            summary('3 file(s) scanned, 2 would change, 1 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: {},
    },
    {
        name: 'check mode with nothing to change',
        tree: { 'settled.ts': settled },
        argv: ['settled.ts', '--check'],
        status: 0,
        transcript: [summary('1 file(s) scanned, 0 would change, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).')],
        after: {},
    },
    {
        name: 'check mode with only a pending change',
        tree: { 'pending.ts': pending },
        argv: ['--check', 'pending.ts'],
        status: 1,
        transcript: [
            'out| would rewrite pending.ts',
            summary('1 file(s) scanned, 1 would change, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: {},
    },
    {
        name: 'check mode with only a diagnostic',
        tree: { 'diagnosed.ts': doubleDiagnosed },
        argv: ['--check', 'diagnosed.ts'],
        status: 1,
        transcript: [
            'warn| reported/diagnosed.ts:2:5: Manual review required.',
            'warn| diagnosed.ts:7:1: Second finding.',
            summary('1 file(s) scanned, 0 would change, 2 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: {},
    },
    {
        name: 'apply mode with a pending change',
        tree: { 'pending.ts': pending, 'settled.ts': settled },
        argv: ['pending.ts', 'settled.ts'],
        status: 0,
        transcript: [
            'out| rewrote pending.ts',
            summary('2 file(s) scanned, 1 changed, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: { 'pending.ts': migrated },
    },
    {
        name: 'apply mode with a diagnostic on a rewritten file',
        tree: { 'diagnosed.ts': diagnosed },
        argv: ['diagnosed.ts'],
        status: 1,
        transcript: [
            'warn| reported/diagnosed.ts:2:5: Manual review required.',
            'out| rewrote diagnosed.ts',
            summary('1 file(s) scanned, 1 changed, 1 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: { 'diagnosed.ts': diagnosed.replace('false', 'true') },
    },
    {
        name: 'apply mode that continues after transform failures',
        tree: { 'failing.ts': failing, 'value.ts': failingWithValue, 'pending.ts': pending },
        argv: ['failing.ts', 'value.ts', 'pending.ts'],
        status: 1,
        transcript: [
            'err| failing.ts: failed to process: planted failure',
            'err| value.ts: failed to process: planted value',
            'out| rewrote pending.ts',
            summary('3 file(s) scanned, 1 changed, 0 unsupported or ambiguous case(s) reported, 2 processing error(s).'),
        ],
        after: { 'pending.ts': migrated },
    },
    {
        name: 'check mode that continues after a transform failure',
        tree: { 'failing.ts': failing, 'settled.ts': settled },
        argv: ['--check', 'failing.ts', 'settled.ts'],
        status: 1,
        transcript: [
            'err| failing.ts: failed to process: planted failure',
            summary('2 file(s) scanned, 0 would change, 0 unsupported or ambiguous case(s) reported, 1 processing error(s).'),
        ],
        after: {},
    },
    {
        name: 'an explicit file without a supported extension',
        tree: { 'notes.txt': pending, 'upper.TS': pending },
        argv: ['notes.txt', 'upper.TS'],
        status: 0,
        transcript: [summary('0 file(s) scanned, 0 changed, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).')],
        after: {},
    },
    {
        name: 'duplicate spellings of one file',
        tree: { 'src/pending.ts': pending },
        argv: ['./src/pending.ts', 'src/pending.ts', 'src', 'ABSOLUTE/src'],
        status: 0,
        transcript: [
            'out| rewrote ./src/pending.ts',
            summary('1 file(s) scanned, 1 changed, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: { 'src/pending.ts': migrated },
    },
    {
        name: 'a directory spelled with a trailing separator and dot segments',
        tree: { 'src/pending.ts': pending },
        argv: ['./src/./'],
        status: 0,
        transcript: [
            'out| rewrote src/pending.ts',
            summary('1 file(s) scanned, 1 changed, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: { 'src/pending.ts': migrated },
    },
    {
        name: 'an absolute directory',
        tree: { 'src/pending.ts': pending },
        argv: ['ABSOLUTE/src'],
        status: 0,
        transcript: [
            'out| rewrote <dir>/src/pending.ts',
            summary('1 file(s) scanned, 1 changed, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: { 'src/pending.ts': migrated },
    },
    {
        name: 'a directory whose name has a supported extension',
        tree: { 'module.ts/index.ts': pending },
        argv: ['module.ts'],
        status: 0,
        transcript: [
            'out| rewrote module.ts/index.ts',
            summary('1 file(s) scanned, 1 changed, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: { 'module.ts/index.ts': migrated },
    },
    {
        name: 'a changed result with identical text and an unchanged result with different text',
        tree: { 'same.ts': 'export const marker = "same";\n', 'different.ts': 'export const marker = "different";\n' },
        argv: ['same.ts', 'different.ts'],
        transform: (file, text) => (file === 'same.ts'
            ? { text, changed: true, diagnostics: [] }
            : { text: 'replaced\n', changed: false, diagnostics: [] }),
        status: 0,
        transcript: [
            'out| rewrote same.ts',
            summary('2 file(s) scanned, 1 changed, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        ],
        after: {},
    },
];

describe('runTransformCli processing', () => {
    it.each(processingCases)('$name', ({ tree, argv, transform, status, transcript, after }) => {
        createTree(tree);
        const resolvedArgv = argv.map((value) => value.replace('ABSOLUTE', directory));

        const result = run(resolvedArgv, transform);

        expect(result.status).toBe(status);
        expect(result.transcript).toEqual(transcript);
        expect(readTree(tree)).toEqual({ ...readTreeExpectation(tree), ...after });
        expect(fs.readdirSync(directory).filter((name) => name.startsWith('.cratis-migrator-'))).toEqual([]);
    });

    it('walks directories recursively and skips excluded, hidden-excluded, linked and unsupported entries', () => {
        const tree = {
            'src/a.ts': pending,
            'src/b.txt': pending,
            'src/.git/c.ts': pending,
            'src/dist/d.ts': pending,
            'src/node_modules/e.ts': pending,
            'src/.yarn/f.ts': pending,
            'src/.hidden/g.mts': pending,
            'src/nested/deeper/h.jsx': pending,
            'src/nested/i.cjs': settled,
            'src/link.ts': { link: 'outside.ts', type: 'file' },
            'src/linked': { link: 'outside', type: 'dir' },
            'outside.ts': pending,
            'outside/j.ts': pending,
            'src/empty': null,
        };
        createTree(tree);

        const result = run(['src']);

        expect(result.status).toBe(0);
        expect(result.transcript.at(-1)).toBe(
            summary('4 file(s) scanned, 3 changed, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        );
        expect(result.transcript.slice(0, -1).sort()).toEqual([
            'out| rewrote src/.hidden/g.mts',
            'out| rewrote src/a.ts',
            'out| rewrote src/nested/deeper/h.jsx',
        ]);
        expect(result.transformSpy.mock.calls.map(([file]) => file).sort()).toEqual([
            'src/.hidden/g.mts',
            'src/a.ts',
            'src/nested/deeper/h.jsx',
            'src/nested/i.cjs',
        ]);
        expect(readTree(tree)).toEqual({
            ...readTreeExpectation(tree),
            'src/a.ts': migrated,
            'src/.hidden/g.mts': migrated,
            'src/nested/deeper/h.jsx': migrated,
        });
    });

    it('walks every supported extension in a directory and only those', () => {
        const extensions = ['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts'];
        const tree = Object.fromEntries([
            ...extensions.map((extension) => [`src/file${extension}`, pending]),
            ...['.json', '.d', '.tsx.bak', '.JS', ''].map((extension) => [`src/other${extension}`, pending]),
        ]);
        createTree(tree);

        const result = run(['--check', 'src']);

        expect(result.status).toBe(1);
        expect(result.transformSpy.mock.calls.map(([file]) => file).sort()).toEqual(
            extensions.map((extension) => `src/file${extension}`).sort(),
        );
        expect(result.transcript.at(-1)).toBe(
            summary('8 file(s) scanned, 8 would change, 0 unsupported or ambiguous case(s) reported, 0 processing error(s).'),
        );
    });

    it('reports a file removed by an earlier transform and continues', () => {
        createTree({ 'first.ts': pending, 'second.ts': pending, 'third.ts': pending });

        const result = run(['first.ts', 'second.ts', 'third.ts'], (file, text, options) => {
            if (file === 'first.ts') fs.rmSync(path.join(directory, 'second.ts'));
            return defaultTransform(file, text, options);
        });

        expect(result.status).toBe(1);
        expect(result.transcript).toEqual([
            'out| rewrote first.ts',
            "err| second.ts: failed to process: ENOENT: no such file or directory, realpath '<dir>/second.ts'",
            'out| rewrote third.ts',
            summary('3 file(s) scanned, 2 changed, 0 unsupported or ambiguous case(s) reported, 1 processing error(s).'),
        ]);
    });

    it('reports a file replaced by a directory before it is processed', () => {
        createTree({ 'first.ts': pending, 'second.ts': pending });

        const result = run(['first.ts', 'second.ts'], (file, text, options) => {
            if (file === 'first.ts') {
                fs.rmSync(path.join(directory, 'second.ts'));
                fs.mkdirSync(path.join(directory, 'second.ts'));
            }
            return defaultTransform(file, text, options);
        });

        expect(result.status).toBe(1);
        expect(result.transcript).toEqual([
            'out| rewrote first.ts',
            'err| second.ts: failed to process: Source is no longer a regular file.',
            summary('2 file(s) scanned, 1 changed, 0 unsupported or ambiguous case(s) reported, 1 processing error(s).'),
        ]);
    });

    it('reports a source edited while its transform runs without overwriting it', () => {
        const edited = 'export const value = "edited during transform";\n';
        createTree({ 'pending.ts': pending });

        const result = run(['pending.ts'], (file, text, options) => {
            fs.writeFileSync(path.join(directory, 'pending.ts'), edited);
            return defaultTransform(file, text, options);
        });

        expect(result.status).toBe(1);
        expect(result.transcript).toEqual([
            'err| pending.ts: failed to process: Source changed during migration.',
            summary('1 file(s) scanned, 1 changed, 0 unsupported or ambiguous case(s) reported, 1 processing error(s).'),
        ]);
        expect(fs.readFileSync(path.join(directory, 'pending.ts'), 'utf8')).toBe(edited);
        expect(fs.readdirSync(directory).filter((name) => name.startsWith('.cratis-migrator-'))).toEqual([]);
    });
});

function readTreeExpectation(tree) {
    return Object.fromEntries(Object.entries(tree).filter(([, content]) => typeof content === 'string'));
}
