// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { randomUUID } from 'node:crypto';
import {
    closeSync, fchmodSync, lstatSync, openSync, readFileSync, readdirSync,
    realpathSync, renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, extname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { packageName as defaultPackageName } from './namespaceMap.js';
import { preflightCompatibility } from './compatibility.js';

const EXTENSIONS = new Set([
    '.js',
    '.jsx',
    '.mjs',
    '.cjs',
    '.ts',
    '.tsx',
    '.mts',
    '.cts',
]);
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.yarn']);

/** Runs one independently invocable Components codemod CLI. */
export function runTransformCli(argv, { command, description, transform }) {
    const args = [...argv];
    let check = false;
    let packageName = defaultPackageName;
    const paths = [];

    while (args.length > 0) {
        const arg = args.shift();
        if (arg === '--check') check = true;
        else if (arg === '--package') {
            const configuredPackage = args.shift();
            if (!configuredPackage) {
                console.error('--package requires a package name.');
                return 1;
            }
            packageName = configuredPackage;
        } else if (arg === '--help' || arg === '-h') {
            printUsage(command, description);
            return 0;
        } else if (arg.startsWith('-')) {
            console.error(`Unknown option: ${arg}`);
            return 1;
        } else paths.push(arg);
    }

    if (paths.length === 0) {
        printUsage(command, description);
        return 1;
    }

    try {
        preflightCompatibility({ packageName });
    } catch (error) {
        console.error(
            `Compatibility preflight failed: ${error instanceof Error ? error.message : String(error)}`,
        );
        return 1;
    }

    let files;
    try {
        files = scanFiles(paths);
    } catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        return 1;
    }

    let changedCount = 0;
    let diagnosticCount = 0;
    let errorCount = 0;
    for (const target of files) {
        const { file, canonical } = target;
        try {
            const stats = inspectPath(target);
            if (!stats.isFile()) throw new Error('Source is no longer a regular file.');
            const original = readFileSync(canonical);
            const result = transform(file, original.toString('utf8'), { packageName });
            for (const diagnostic of result.diagnostics) {
                diagnosticCount += 1;
                console.warn(
                    `${diagnostic.file}:${diagnostic.line}:${diagnostic.column}: ${diagnostic.message}`,
                );
            }
            if (result.changed) {
                changedCount += 1;
                if (check) console.log(`would rewrite ${file}`);
                else {
                    replaceFile(target, stats, original, result.text);
                    console.log(`rewrote ${file}`);
                }
            }
        } catch (error) {
            errorCount += 1;
            console.error(
                `${file}: failed to process: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    console.log(
        `\n${files.length} file(s) scanned, ${changedCount} ${check ? 'would change' : 'changed'}, ${diagnosticCount} unsupported or ambiguous case(s) reported, ${errorCount} processing error(s).`,
    );
    if (diagnosticCount > 0 || errorCount > 0 || (check && changedCount > 0)) return 1;
    return 0;
}

function printUsage(command, description) {
    console.log(
        [
            `Usage: ${command} [--check] [--package <name>] <path...>`,
            '',
            description,
            '',
            'Options:',
            '  --check           Report what would change without writing files; exits 1 if',
            '                    anything would change or manual review is required.',
            '  --package <name>  Components package name (default: @cratis/components).',
            '',
            '<path...> may be files or directories; directories are walked recursively for',
            '.js/.jsx/.mjs/.cjs/.ts/.tsx/.mts/.cts files, skipping node_modules,',
            'dist, .git, and .yarn.',
        ].join('\n'),
    );
}

function scanFiles(paths) {
    const collected = new Map();
    for (const file of paths) {
        const root = resolveScanRoot(file);
        collectFiles({ file, root, canonical: root }, collected);
    }
    return [...collected.values()];
}

// Each explicit file or directory is its own scan root. Inspect the supplied
// spelling before resolving it so neither a symlink nor an excluded segment
// can be hidden by normalization (for example by a following '..').
function resolveScanRoot(input) {
    if (!input) throw new Error('Scan path must not be empty.');
    const inputPath = sep === '\\' ? input.replaceAll('/', sep) : input;
    // The operating system must accept the path as supplied: normalization below
    // would otherwise skip a component it refuses to traverse (for example '..').
    lstatSync(inputPath);
    const { root } = parse(inputPath);
    let current = root ? resolve(root) : realpathSync.native('.');
    let stats;
    for (const segment of inputPath.slice(root.length).split(sep)) {
        if (stats && !stats.isDirectory()) {
            throw new Error(`${input}: not a directory: ${current}`);
        }
        if (!segment || segment === '.') continue;
        current = join(current, segment);
        if (SKIP_DIRS.has(segment)) throw new Error(`${input}: excluded scan path.`);
        stats = lstatSync(current);
        if (stats.isSymbolicLink()) {
            throw new Error(`${input}: symbolic link inputs are not supported.`);
        }
    }
    return realpathSync.native(current);
}

function inspectPath({ canonical, root }) {
    const resolved = realpathSync.native(canonical);
    const stats = lstatSync(canonical, { bigint: true });
    if (stats.isSymbolicLink()) throw new Error(`${canonical}: symbolic links are not supported.`);
    if (resolved !== canonical || !isWithin(root, resolved)) {
        throw new Error(`${canonical}: path changed or is outside its scan root.`);
    }
    if (resolved.split(sep).some((segment) => SKIP_DIRS.has(segment))) {
        throw new Error(`${canonical}: excluded scan path.`);
    }
    return stats;
}

function isWithin(root, file) {
    const fromRoot = relative(root, file);
    return !isAbsolute(fromRoot) && fromRoot.split(sep)[0] !== '..';
}

function collectFiles(target, files) {
    const { file, canonical, root } = target;
    const stats = inspectPath(target);
    if (stats.isFile() && EXTENSIONS.has(extname(file)) && !files.has(canonical)) {
        files.set(canonical, target);
    }
    if (!stats.isDirectory()) return;
    for (const entry of readdirSync(canonical, { withFileTypes: true })) {
        const { name } = entry;
        if (SKIP_DIRS.has(name)) continue;
        if (entry.isDirectory() || (entry.isFile() && EXTENSIONS.has(extname(name)))) {
            collectFiles({ file: join(file, name), canonical: join(canonical, name), root }, files);
        }
    }
}

function replaceFile(target, originalStats, original, text) {
    const file = target.canonical;
    verifyOriginal(target, originalStats);
    const temporary = join(dirname(file), `.cratis-migrator-${randomUUID()}.tmp`);
    const descriptor = openSync(temporary, 'wx', 0o600);
    let renamed = false;
    try {
        try {
            writeFileSync(descriptor, text, 'utf8');
            fchmodSync(descriptor, Number(originalStats.mode & 0o7777n));
        } finally {
            closeSync(descriptor);
        }
        verifyOriginal(target, originalStats);
        if (!readFileSync(file).equals(original)) throw new Error('Source changed during migration.');
        // Recheck containment and metadata immediately before renaming. Both
        // protections are best-effort if the tree changes while the CLI runs.
        verifyOriginal(target, originalStats);
        renameSync(temporary, file);
        renamed = true;
    } finally {
        if (!renamed) unlinkSync(temporary);
    }
}

function verifyOriginal(target, original) {
    const current = inspectPath(target);
    const fields = ['dev', 'ino', 'size', 'mtimeNs', 'ctimeNs'];
    if (!current.isFile() || fields.some((field) => current[field] !== original[field])) {
        throw new Error('Source changed during migration.');
    }
}
