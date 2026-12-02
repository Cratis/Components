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
    const options = parseArguments(argv);
    if (options.error) {
        console.error(options.error);
        return 1;
    }
    if (options.help) {
        printUsage(command, description);
        return 0;
    }
    if (options.paths.length === 0) {
        printUsage(command, description);
        return 1;
    }

    const files = preflightAndScan(options);
    if (!files) return 1;

    const totals = processFiles(files, { ...options, transform });
    printSummary(files.length, totals, options.check);
    return exitCodeFor(totals, options.check);
}

function parseArguments(argv) {
    const args = [...argv];
    const options = { check: false, packageName: defaultPackageName, paths: [] };
    while (args.length > 0) {
        const outcome = parseArgument(args.shift(), args, options);
        if (outcome) return outcome;
    }
    return options;
}

// Applies one argument to the options. Returns an outcome only when parsing
// must stop: a help request or an error message.
function parseArgument(arg, remaining, options) {
    if (arg === '--check') options.check = true;
    else if (arg === '--package') return parsePackageName(remaining.shift(), options);
    else if (arg === '--help' || arg === '-h') return { help: true };
    else if (arg.startsWith('-')) return { error: `Unknown option: ${arg}` };
    else options.paths.push(arg);
    return undefined;
}

function parsePackageName(configuredPackage, options) {
    if (!configuredPackage) return { error: '--package requires a package name.' };
    options.packageName = configuredPackage;
    return undefined;
}

function preflightAndScan({ packageName, paths }) {
    try {
        preflightCompatibility({ packageName });
    } catch (error) {
        console.error(`Compatibility preflight failed: ${describeError(error)}`);
        return undefined;
    }

    try {
        return scanFiles(paths);
    } catch (error) {
        console.error(describeError(error));
        return undefined;
    }
}

function processFiles(files, options) {
    const totals = { changed: 0, diagnostics: 0, errors: 0 };
    for (const target of files) {
        try {
            processFile(target, options, totals);
        } catch (error) {
            totals.errors += 1;
            console.error(`${target.file}: failed to process: ${describeError(error)}`);
        }
    }
    return totals;
}

function processFile(target, { check, packageName, transform }, totals) {
    const { file, canonical } = target;
    const stats = inspectPath(target);
    if (!stats.isFile()) throw new Error('Source is no longer a regular file.');
    const original = readFileSync(canonical);
    const result = transform(file, original.toString('utf8'), { packageName });
    reportDiagnostics(result.diagnostics, totals);
    if (!result.changed) return;
    totals.changed += 1;
    if (check) {
        console.log(`would rewrite ${file}`);
        return;
    }
    replaceFile(target, stats, original, result.text);
    console.log(`rewrote ${file}`);
}

function reportDiagnostics(diagnostics, totals) {
    for (const diagnostic of diagnostics) {
        totals.diagnostics += 1;
        console.warn(
            `${diagnostic.file}:${diagnostic.line}:${diagnostic.column}: ${diagnostic.message}`,
        );
    }
}

function printSummary(scanned, { changed, diagnostics, errors }, check) {
    console.log(
        `\n${scanned} file(s) scanned, ${changed} ${check ? 'would change' : 'changed'}, ${diagnostics} unsupported or ambiguous case(s) reported, ${errors} processing error(s).`,
    );
}

function exitCodeFor({ changed, diagnostics, errors }, check) {
    const needsReview = diagnostics > 0 || errors > 0;
    const pendingInCheck = check && changed > 0;
    return needsReview || pendingInCheck ? 1 : 0;
}

function describeError(error) {
    return error instanceof Error ? error.message : String(error);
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
    let position = { current: root ? resolve(root) : realpathSync.native('.') };
    for (const segment of inputPath.slice(root.length).split(sep)) {
        assertTraversable(input, position);
        if (isCurrentDirectorySegment(segment)) continue;
        position = enterSegment(input, position.current, segment);
    }
    return realpathSync.native(position.current);
}

function assertTraversable(input, { current, stats }) {
    if (stats && !stats.isDirectory()) {
        throw new Error(`${input}: not a directory: ${current}`);
    }
}

function isCurrentDirectorySegment(segment) {
    return !segment || segment === '.';
}

function enterSegment(input, parent, segment) {
    const current = join(parent, segment);
    if (SKIP_DIRS.has(segment)) throw new Error(`${input}: excluded scan path.`);
    const stats = lstatSync(current);
    if (stats.isSymbolicLink()) {
        throw new Error(`${input}: symbolic link inputs are not supported.`);
    }
    return { current, stats };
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
    const stats = inspectPath(target);
    if (stats.isFile() && isSupportedSource(target.file)) addOnce(files, target);
    if (stats.isDirectory()) collectEntries(target, files);
}

function addOnce(files, target) {
    if (!files.has(target.canonical)) files.set(target.canonical, target);
}

function collectEntries({ file, canonical, root }, files) {
    for (const entry of readdirSync(canonical, { withFileTypes: true })) {
        const { name } = entry;
        if (shouldVisit(entry)) {
            collectFiles({ file: join(file, name), canonical: join(canonical, name), root }, files);
        }
    }
}

function shouldVisit(entry) {
    if (SKIP_DIRS.has(entry.name)) return false;
    if (entry.isDirectory()) return true;
    return entry.isFile() && isSupportedSource(entry.name);
}

function isSupportedSource(name) {
    return EXTENSIONS.has(extname(name));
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
