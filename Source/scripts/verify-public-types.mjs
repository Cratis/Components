// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/*
 * Verifies that every public JavaScript subpath declared in `exports` of Source/package.json
 * can be consumed by an *external*, strict (`skipLibCheck: false`) TypeScript 6 or 7 project - not
 * just by Components' own (`skipLibCheck: true`) internal build. Cratis/Components#176.
 *
 * What "external" means here: this script `yarn pack`s the real publish artifact (the same
 * command CI/npm use), extracts it into a scratch `node_modules/@cratis/components`, and creates
 * one throwaway TypeScript project per subpath that imports nothing but the packed declarations -
 * mirroring a consumer application. Every dependency the declarations need to resolve (react,
 * pixi.js, @cratis/arc, @cratis/arc.react, @cratis/fundamentals, ...) is borrowed via symlink from
 * this monorepo's already-installed node_modules; nothing is fetched from the network.
 *
 * Two resolution modes are checked for every subpath: `bundler` (the common consumer setup -
 * Vite, webpack, esbuild, ...) and `nodenext` (strict Node ESM resolution, where relative
 * declaration specifiers must carry an explicit extension).
 *
 * `skipLibCheck: false` stays on for every fixture - that is the entire point of this script.
 * A subpath that reproduces a known, external, upstream issue is not silently made to pass by
 * flipping skipLibCheck; its diagnostics are matched, code-for-code and file-for-file, against
 * verify-public-types.exceptions.json. An unmatched diagnostic fails the run. A diagnostic
 * anchored in Components' declarations can only be recognized as an upstream cascade when the
 * same compiler run also contains its exact reviewed TS2834/TS2835 root cause under the matching
 * upstream package; message similarity alone can never suppress it. A listed exception that stops
 * reproducing also fails the run: its removal condition is presumed met and the metadata is stale.
 *
 * A type-fidelity assertion accompanies every subpath: the declaration file TypeScript actually
 * resolved is hashed and compared byte-for-byte against the same member read directly out of the
 * freshly produced .tgz, and its resolved real path is asserted to sit under this run's scratch
 * directory (never under Source/ - ruling out source files or the live workspace symlink) and to
 * report the exact version being published. That is what proves a fixture exercised the packed
 * release candidate's declarations, not source .tsx, a stale dist/, or another installed version.
 *
 * Usage:  node scripts/verify-public-types.mjs [--keep-fixtures] [--only <subpath>] [--report <path>]
 * Exits non-zero on any FAIL, EXCEPTION_STALE, or fidelity-assertion failure.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { getTypeScriptCompiler } from '../../scripts/lib/typescript-compiler.mjs';
import { normalizeTypeScriptDiagnosticPath } from '../../scripts/lib/typescript-diagnostic-path.mjs';
import { fileURLToPath } from 'node:url';
import {
    isOwnedDeclarationDiagnostic,
    matchesExternalIssue,
    matchesPairedOwnedCascade,
    publicTypeIssueForCompiler,
} from './lib/public-type-exceptions.mjs';
import { readTarEntries } from './lib/packed-artifact.mjs';

const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const monorepoRoot = path.resolve(packageDir, '..');
const scriptsDir = path.join(packageDir, 'scripts');

const args = process.argv.slice(2);
const keepFixtures = args.includes('--keep-fixtures');
const onlyIndex = args.indexOf('--only');
const only = onlyIndex >= 0 ? args[onlyIndex + 1] : undefined;
const reportIndex = args.indexOf('--report');
const reportPath = reportIndex >= 0 ? path.resolve(args[reportIndex + 1]) : undefined;

const fail = (message) => {
    console.error(`\nverify-public-types: ${message}`);
    process.exit(1);
};

const readJson = (file) => {
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
        fail(
            `Could not read ${file}: ${error instanceof Error ? error.message : String(error)}`,
        );
    }
};

const extractPackedArtifact = (entries, destination) => {
    const packagePrefix = 'package/';
    for (const [entryName, content] of entries) {
        if (!entryName.startsWith(packagePrefix)) continue;
        const relative = entryName.slice(packagePrefix.length);
        if (!relative) continue;
        const target = path.resolve(destination, relative);
        if (!target.startsWith(`${path.resolve(destination)}${path.sep}`)) {
            fail(`Unsafe archive path '${entryName}'.`);
        }
        mkdirSync(path.dirname(target), { recursive: true });
        writeFileSync(target, content);
    }
};

const linkInstalledEntry = (source, destination, directoryEntry) => {
    if (process.platform === 'win32') {
        if (directoryEntry.isFile()) copyFileSync(source, destination);
        else symlinkSync(realpathSync(source), destination, 'junction');
        return;
    }
    symlinkSync(source, destination, directoryEntry.isDirectory() ? 'dir' : 'file');
};

const pkg = readJson(path.join(packageDir, 'package.json'));
const exceptions = readJson(path.join(scriptsDir, 'verify-public-types.exceptions.json'));

const esmRoot = path.join(packageDir, path.dirname(pkg.module ?? 'dist/esm/index.js'));
if (!existsSync(esmRoot)) {
    fail(
        `Built output not found at ${esmRoot}. Run the publish build first: ` +
            '`yarn workspace @cratis/components run prepare`.',
    );
}

const { path: tscBin } = getTypeScriptCompiler();
const installedTsVersion = spawnSync(process.execPath, [tscBin, '--version'], {
    encoding: 'utf8',
})
    .stdout.trim()
    .replace(/^Version\s+/, '');
if (!exceptions.typeScriptVersions.includes(installedTsVersion)) {
    fail(
        `Installed TypeScript is ${installedTsVersion}, but exceptions metadata was captured ` +
            `against ${exceptions.typeScriptVersions.join(', ')}. Regenerate and review the strict matrix ` +
            'before changing the pinned validation version.',
    );
}

/** Non-JS export targets (CSS, the manifest itself) - out of scope, verify-exports.mjs covers them. */
const isAsset = (target) => typeof target === 'string' && /\.(css|json)$/u.test(target);

/** JS subpaths: every `exports` entry whose `types`/`import` targets are `.d.ts`/`.js` files. */
const jsSubpaths = Object.entries(pkg.exports ?? {})
    .filter(([subpath]) => subpath !== './package.json')
    .filter(([, value]) => value && typeof value === 'object')
    .filter(([, value]) => !isAsset(value.import) && !isAsset(value.types))
    .filter(
        ([, value]) =>
            typeof value.types === 'string' && typeof value.import === 'string',
    )
    .map(([subpath, value]) => ({
        subpath,
        specifier:
            subpath === '.' ? pkg.name : `${pkg.name}/${subpath.replace(/^\.\//, '')}`,
        declarationRelPath: value.types.replace(/^\.\//, ''),
    }));

if (jsSubpaths.length === 0)
    fail('No JavaScript subpaths found in `exports` - nothing to verify.');

const rootNodeModules = path.join(monorepoRoot, 'node_modules');
if (!existsSync(rootNodeModules)) {
    fail(
        `${rootNodeModules} does not exist. Run \`yarn install\` at the repo root first.`,
    );
}

const installedPackageVersion = (packageName) => {
    const manifest = path.join(
        rootNodeModules,
        ...packageName.split('/'),
        'package.json',
    );
    if (!existsSync(manifest)) {
        fail(`Exception metadata names '${packageName}', but it is not installed.`);
    }
    return readJson(manifest).version;
};

const parsePinnedPackage = (specifier, context) => {
    const separator = specifier.lastIndexOf('@');
    if (separator <= 0 || separator === specifier.length - 1) {
        fail(`${context} must use an exact package@version value; got '${specifier}'.`);
    }
    return {
        name: specifier.slice(0, separator),
        version: specifier.slice(separator + 1),
    };
};

const supportedModes = new Set(['bundler', 'nodenext']);
const exactVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u;
const diagnosticCode = /^TS\d+$/u;

const isNonEmptyArray = (value) => Array.isArray(value) && value.length > 0;

const isDiagnosticCodeList = (codes) =>
    isNonEmptyArray(codes) && codes.every((code) => diagnosticCode.test(code));

const isResolutionModeList = (modes) =>
    isNonEmptyArray(modes) && modes.every((mode) => supportedModes.has(mode));

const hasMatcher = (issue) =>
    isNonEmptyArray(issue.filePrefixes) || isNonEmptyArray(issue.messagePatterns);

const hasValidCompilerSpecificCodes = (issue) =>
    Object.entries(issue.diagnosticCodesByTypeScriptVersion ?? {}).every(
        ([version, codes]) =>
            exceptions.typeScriptVersions.includes(version) && isDiagnosticCodeList(codes),
    );

/** The cascade's message pattern is one of the issue's own patterns and not already claimed by another cascade. */
const hasListedCascadePattern = (cascade, issue, claimedPatterns) =>
    Boolean(cascade.messagePattern) &&
    !claimedPatterns.has(cascade.messagePattern) &&
    (issue.messagePatterns ?? []).includes(cascade.messagePattern);

/** The cascade's root cause names one of the issue's file prefixes and only codes the issue reviewed. */
const hasListedRootCause = (cascade, issue) =>
    Boolean(cascade.rootCauseFilePrefix) &&
    (issue.filePrefixes ?? []).includes(cascade.rootCauseFilePrefix) &&
    isNonEmptyArray(cascade.rootCauseDiagnosticCodes) &&
    cascade.rootCauseDiagnosticCodes.every((code) => issue.diagnosticCodes.includes(code));

const hasValidOwnedCascades = (issue) => {
    const claimedPatterns = new Set();
    return (issue.ownedCascades ?? []).every((cascade) => {
        if (!hasListedCascadePattern(cascade, issue, claimedPatterns)) return false;
        if (!hasListedRootCause(cascade, issue)) return false;
        claimedPatterns.add(cascade.messagePattern);
        return true;
    });
};

/** Shape rules for one upstream issue, checked in order; the first broken rule fails the run. */
const upstreamIssueRules = [
    [(issue) => isNonEmptyArray(issue.upstreamPackages), 'must name at least one exact upstream package.'],
    [(issue) => isResolutionModeList(issue.resolutionModes), 'has invalid resolutionModes metadata.'],
    [(issue) => isDiagnosticCodeList(issue.diagnosticCodes), 'has invalid diagnosticCodes metadata.'],
    [hasMatcher, 'must have a file prefix or message pattern.'],
    [hasValidCompilerSpecificCodes, 'has invalid compiler-specific diagnostic codes.'],
    [hasValidOwnedCascades, 'has invalid owned-cascade metadata.'],
];

const validateViaPackage = (issue, specifier) => {
    const via = parsePinnedPackage(specifier, `Exception '${issue.id}' via`);
    if (!exactVersion.test(via.version)) {
        fail(`Exception '${issue.id}' must pin its via package exactly.`);
    }
    const installedVia = installedPackageVersion(via.name);
    if (installedVia !== via.version) {
        fail(
            `Exception '${issue.id}' names ${via.name}@${via.version} as its ` +
                `source, but ${installedVia} is installed.`,
        );
    }
};

const validateUpstreamPackage = (issue, upstream) => {
    if (!upstream.name || !exactVersion.test(upstream.version ?? '')) {
        fail(`Exception '${issue.id}' must pin every upstream package exactly.`);
    }
    const installed = installedPackageVersion(upstream.name);
    if (installed !== upstream.version) {
        fail(
            `Exception '${issue.id}' pins ${upstream.name}@${upstream.version}, ` +
                `but ${installed} is installed. Reproduce and review the exception ` +
                'before updating its metadata.',
        );
    }
    if (upstream.via) validateViaPackage(issue, upstream.via);
};

const validateUpstreamIssue = (issue, issuesById) => {
    if (!issue.id || issuesById.has(issue.id)) {
        fail(`Exception metadata has a missing or duplicate issue id '${issue.id}'.`);
    }
    issuesById.set(issue.id, issue);
    for (const [isValid, problem] of upstreamIssueRules) {
        if (!isValid(issue)) fail(`Exception '${issue.id}' ${problem}`);
    }
    for (const upstream of issue.upstreamPackages) validateUpstreamPackage(issue, upstream);
};

const validateIssueReference = ({ subpath, mode, issueId }, { issuesById, referencedIssues }) => {
    const issue = issuesById.get(issueId);
    if (!issue) {
        fail(`Exception metadata references unknown issue '${issueId}'.`);
    }
    if (!issue.resolutionModes.includes(mode)) {
        fail(
            `Exception '${issueId}' is assigned to undeclared mode '${mode}' ` +
                `for '${subpath}'.`,
        );
    }
    referencedIssues.add(issueId);
};

const validateModeIssues = (subpath, [mode, issueIds], metadata) => {
    if (!supportedModes.has(mode) || !isNonEmptyArray(issueIds)) {
        fail(`Exception metadata for '${subpath}' has invalid mode '${mode}'.`);
    }
    for (const issueId of issueIds) validateIssueReference({ subpath, mode, issueId }, metadata);
};

const validateSubpathException = (entry, metadata) => {
    const { publicSubpaths, configuredSubpaths } = metadata;
    if (!publicSubpaths.has(entry.subpath) || configuredSubpaths.has(entry.subpath)) {
        fail(`Exception metadata has an unknown or duplicate subpath '${entry.subpath}'.`);
    }
    configuredSubpaths.add(entry.subpath);
    for (const modeIssues of Object.entries(entry.resolutionModes ?? {})) {
        validateModeIssues(entry.subpath, modeIssues, metadata);
    }
};

const validateExceptionMetadata = () => {
    const metadata = {
        publicSubpaths: new Set(jsSubpaths.map((entry) => entry.subpath)),
        configuredSubpaths: new Set(),
        issuesById: new Map(),
        referencedIssues: new Set(),
    };
    for (const issue of exceptions.upstreamIssues ?? []) validateUpstreamIssue(issue, metadata.issuesById);
    for (const entry of exceptions.exceptions ?? []) validateSubpathException(entry, metadata);

    const unusedIssues = [...metadata.issuesById.keys()].filter(
        (id) => !metadata.referencedIssues.has(id),
    );
    if (unusedIssues.length > 0) {
        fail(`Exception metadata has unused upstream issue(s): ${unusedIssues.join(', ')}.`);
    }
};

validateExceptionMetadata();

const selected = only ? jsSubpaths.filter((entry) => entry.subpath === only) : jsSubpaths;
if (only && selected.length === 0)
    fail(`--only ${only} does not match any exports subpath.`);

// --- 1. Pack the real publish artifact (same command CI/npm use) ------------------------------

// Resolve immediately: on macOS, os.tmpdir() sits under a symlink (/var -> /private/var), and
// realpathSync() on files created below would otherwise never equal the un-resolved scratchRoot.
const scratchRoot = realpathSync(
    mkdtempSync(path.join(tmpdir(), 'cratis-components-verify-public-types-')),
);
let scratchRemoved = false;
const removeScratch = () => {
    if (keepFixtures || scratchRemoved) return;
    scratchRemoved = true;
    rmSync(scratchRoot, { recursive: true, force: true });
};
process.once('exit', removeScratch);
const tgzPath = path.join(scratchRoot, 'cratis-components.tgz');

console.log(`Packing ${pkg.name}@${pkg.version} ...`);
const packResult = spawnSync('yarn', ['pack', '--out', tgzPath], {
    cwd: packageDir,
    encoding: 'utf8',
    timeout: 180_000,
});
if (packResult.status !== 0) {
    fail(`\`yarn pack\` failed:\n${packResult.stderr || packResult.stdout}`);
}
if (!existsSync(tgzPath)) fail(`\`yarn pack\` did not produce ${tgzPath}.`);

// --- 2. Extract the packed artifact into a scratch node_modules, borrowing every other -------
//        already-installed dependency by symlink from the monorepo root. No network is used.

const scratchNodeModules = path.join(scratchRoot, 'node_modules');
mkdirSync(scratchNodeModules, { recursive: true });

for (const entry of readdirSync(rootNodeModules, { withFileTypes: true })) {
    if (entry.name === '@cratis' || entry.name === '.bin') continue;
    linkInstalledEntry(
        path.join(rootNodeModules, entry.name),
        path.join(scratchNodeModules, entry.name),
        entry,
    );
}

const scratchCratisScope = path.join(scratchNodeModules, '@cratis');
mkdirSync(scratchCratisScope, { recursive: true });
const rootCratisScope = path.join(rootNodeModules, '@cratis');
for (const entry of readdirSync(rootCratisScope, { withFileTypes: true })) {
    if (entry.name === 'components') continue; // overridden below with the packed artifact.
    linkInstalledEntry(
        path.join(rootCratisScope, entry.name),
        path.join(scratchCratisScope, entry.name),
        entry,
    );
}

// Extracted for real (not symlinked) - this directory *is* the packed artifact under test.
const packedComponentsDir = path.join(scratchCratisScope, 'components');
mkdirSync(packedComponentsDir, { recursive: true });
let tarEntries;
try {
    tarEntries = readTarEntries(tgzPath);
    extractPackedArtifact(tarEntries, packedComponentsDir);
} catch (error) {
    fail(
        `Extracting ${tgzPath} failed: ${error instanceof Error ? error.message : String(error)}`,
    );
}

const packedPackageJson = readJson(path.join(packedComponentsDir, 'package.json'));
if (packedPackageJson.version !== pkg.version) {
    fail(
        `Type-fidelity check failed before any subpath ran: the packed artifact reports version ` +
            `${packedPackageJson.version}, but Source/package.json declares ${pkg.version}.`,
    );
}

/** Reads one member's bytes straight out of the .tgz, independent of the extracted copy on disk. */
const readTarballMember = (relPath) => tarEntries.get(`package/${relPath}`);

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

// --- 3. Per-subpath, per-mode TypeScript project fixtures -------------------------------------

const modes = ['bundler', 'nodenext'];

const tsconfigFor = (mode) => ({
    compilerOptions: {
        target: 'ES2022',
        module: mode === 'nodenext' ? 'NodeNext' : 'ES2022',
        moduleResolution: mode === 'nodenext' ? 'NodeNext' : 'bundler',
        strict: true,
        skipLibCheck: false,
        noEmit: true,
        jsx: 'react-jsx',
        esModuleInterop: true,
        lib: ['ESNext', 'DOM', 'DOM.Iterable'],
    },
    include: [mode === 'nodenext' ? 'consumer.mts' : 'consumer.ts'],
});

const sanitize = (subpath) =>
    subpath === '.' ? 'root' : subpath.replace(/^\.\//, '').replace(/\//g, '_');

const consumerSourceFor = (subpath, specifier) => {
    if (subpath === './DataPage') {
        return `import type { IObservableQueryFor } from '@cratis/arc/queries';
import { DataPage, MenuItem, type DataPageProps, type DataPageSelection } from '${specifier}';
interface Row { id: string; name: string; }
type ListObservableQueryProps = DataPageProps<IObservableQueryFor<Row[], object>, Row, object>;
declare const listObservableQueryProps: ListObservableQueryProps;
void listObservableQueryProps;

MenuItem<Row>({
    command: (selection) => {
        const snapshot: DataPageSelection<Row> = selection;
        void snapshot;
        // @ts-expect-error selectedItems requires narrowing to multiple selection.
        void selection.selectedItems;
        if (selection.selectionMode === 'single') {
            const name: string | undefined = selection.selectedItem?.name;
            void name;
            // @ts-expect-error The selected row has no field named missingField.
            void selection.selectedItem?.missingField;
        } else {
            const rows: readonly Row[] = selection.selectedItems;
            const names: string[] = rows.map((row) => row.name);
            void names;
            // @ts-expect-error The selection array is readonly.
            selection.selectedItems.push({ id: 'sample-1', name: 'Sample User 01' });
        }
    },
    disabled: (selection) => selection.selectionMode === 'single' && !selection.selectedItem?.id,
});

DataPage.MenuItem<Row>({
    command: (selection) => {
        if (selection.selectionMode === 'multiple') {
            const ids: string[] = selection.selectedItems.map((row) => row.id);
            void ids;
        } else {
            const row: Row | null | undefined = selection.selectedItem;
            void row;
        }
    },
    disabled: (selection) => {
        // @ts-expect-error selectedItem requires narrowing to single selection.
        void selection.selectedItem;
        if (selection.selectionMode === 'multiple') {
            // @ts-expect-error Predicate rows retain the supplied Row type.
            void selection.selectedItems[0]?.missingField;
            return selection.selectedItems.some((row) => row.name.length === 0);
        }
        return !selection.selectedItem?.name;
    },
});

MenuItem<Row>({ command: () => undefined, disabled: false });
export * from '${specifier}';
`;
    }
    if (subpath === './Canvas') {
        return `import { findOwnReaction } from '${specifier}';
void findOwnReaction;
export * from '${specifier}';
`;
    }
    if (subpath === './DataTables') {
        return `import { resolveDataTableFilterMatcher } from '${specifier}';
void resolveDataTableFilterMatcher;
export * from '${specifier}';
`;
    }
    return `export * from '${specifier}';\n`;
};

/** Parses `file(line,col): error TSxxxx: message` lines and normalizes `file` to a package-relative id. */
function parseDiagnostics(stdout) {
    const diagnosticLine = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/u;
    const diagnostics = [];
    for (const line of stdout.split(/\r?\n/u)) {
        const match = line.match(diagnosticLine);
        if (!match) continue;
        const [, rawFile, lineNo, , code, message] = match;
        const absolute = path.resolve(rawFile);
        const marker = `${path.sep}node_modules${path.sep}`;
        const lastNodeModules = absolute.lastIndexOf(marker);
        const file =
            lastNodeModules >= 0
                ? absolute
                      .slice(lastNodeModules + marker.length)
                      .split(path.sep)
                      .join('/')
                : path.relative(scratchRoot, absolute).split(path.sep).join('/');
        diagnostics.push({
            code,
            file: normalizeTypeScriptDiagnosticPath(file, installedTsVersion),
            reportedFile: file,
            line: Number(lineNo),
            message,
        });
    }
    return diagnostics;
}

/** Exceptions applicable to one (subpath, mode), expanded to {issueId, codes, filePrefixes}[]. */
function allowedIssuesFor(subpath, mode) {
    const entry = exceptions.exceptions.find(
        (candidate) => candidate.subpath === subpath,
    );
    const issueIds = entry?.resolutionModes?.[mode] ?? [];
    return issueIds.map((id) => {
        const issue = exceptions.upstreamIssues.find((candidate) => candidate.id === id);
        if (!issue)
            fail(`exceptions metadata references unknown upstream issue id '${id}'.`);
        return publicTypeIssueForCompiler(issue, installedTsVersion);
    });
}

const results = [];
const fixturesRoot = path.join(scratchRoot, 'fixtures');
mkdirSync(fixturesRoot, { recursive: true });

for (const { subpath, specifier, declarationRelPath } of selected) {
    // --- Type-fidelity assertion: the resolved declaration is the just-packed artifact. --------
    const resolvedDeclarationPath = path.join(packedComponentsDir, declarationRelPath);
    const fidelity = { subpath, ok: true, problems: [] };
    if (existsSync(resolvedDeclarationPath)) {
        const onDisk = readFileSync(resolvedDeclarationPath);
        const fromTarball = readTarballMember(declarationRelPath);
        if (!fromTarball) {
            fidelity.ok = false;
            fidelity.problems.push(
                `could not re-read package/${declarationRelPath} from the .tgz`,
            );
        } else if (sha256(onDisk) !== sha256(fromTarball)) {
            fidelity.ok = false;
            fidelity.problems.push(
                'on-disk declaration does not byte-match the .tgz member - resolution did not use ' +
                    'the packed artifact',
            );
        }
        const realOnDisk = realpathSync(resolvedDeclarationPath);
        if (realOnDisk.startsWith(packageDir + path.sep)) {
            fidelity.ok = false;
            fidelity.problems.push(
                `resolved real path ${realOnDisk} is under Source/ (source files or the workspace ` +
                    'symlink), not the packed artifact',
            );
        }
        if (
            !realOnDisk.startsWith(scratchRoot + path.sep) &&
            realOnDisk !== resolvedDeclarationPath
        ) {
            fidelity.ok = false;
            fidelity.problems.push(
                `resolved real path ${realOnDisk} is outside this run's scratch dir`,
            );
        }
    } else {
        fidelity.ok = false;
        fidelity.problems.push(`declaration file missing at ${resolvedDeclarationPath}`);
    }

    for (const mode of modes) {
        const fixtureDir = path.join(fixturesRoot, `${sanitize(subpath)}-${mode}`);
        mkdirSync(fixtureDir, { recursive: true });
        writeFileSync(
            path.join(fixtureDir, 'tsconfig.json'),
            JSON.stringify(tsconfigFor(mode), null, 4),
        );
        const consumerFile = mode === 'nodenext' ? 'consumer.mts' : 'consumer.ts';
        writeFileSync(
            path.join(fixtureDir, consumerFile),
            consumerSourceFor(subpath, specifier),
        );
        if (mode === 'nodenext') {
            writeFileSync(
                path.join(fixtureDir, 'package.json'),
                JSON.stringify({ private: true, type: 'module' }, null, 4),
            );
        }

        const run = spawnSync(
            process.execPath,
            [tscBin, '-p', 'tsconfig.json', '--noEmit'],
            {
                cwd: fixtureDir,
                encoding: 'utf8',
                timeout: 60_000,
            },
        );
        // tsc exits 2 on a fatal config error even with zero reported diagnostics - treat that as
        // an unparseable failure rather than silently reporting a clean pass.
        const diagnostics = parseDiagnostics(run.stdout ?? '');
        if (run.status !== 0 && diagnostics.length === 0) {
            diagnostics.push({
                code: 'TS0000',
                file: 'tsc',
                line: 0,
                message: `tsc exited ${run.status} with no parseable diagnostics: ${(run.stderr || run.stdout || '').slice(0, 400)}`,
            });
        }

        const allowedIssues = allowedIssuesFor(subpath, mode);
        const matchesIssue = (diagnostic, issue) =>
            matchesExternalIssue(diagnostic, issue, pkg.name) ||
            matchesPairedOwnedCascade(diagnostic, issue, diagnostics, pkg.name);
        const isOwnedDeclaration = (diagnostic) =>
            isOwnedDeclarationDiagnostic(diagnostic, pkg.name);
        const isCovered = (diagnostic) =>
            allowedIssues.some((issue) => matchesIssue(diagnostic, issue));

        const unexpected = diagnostics.filter((diagnostic) => !isCovered(diagnostic));
        const ownDeclarationRegressions = unexpected.filter(isOwnedDeclaration);

        // An exception is stale once none of its reviewed external or paired-cascade diagnostics
        // reproduce anymore for this (subpath, mode).
        const staleIssues = allowedIssues.filter(
            (issue) => !diagnostics.some((diagnostic) => matchesIssue(diagnostic, issue)),
        );

        let status;
        if (unexpected.length > 0) status = 'FAIL';
        else if (staleIssues.length > 0) status = 'EXCEPTION_STALE';
        else if (diagnostics.length > 0) status = 'PASS_WITH_EXCEPTION';
        else status = 'PASS';

        results.push({
            subpath,
            mode,
            status,
            diagnosticCodes: [...new Set(diagnostics.map((d) => d.code))],
            diagnostics,
            unexpected,
            ownDeclarationRegressions,
            staleIssues: staleIssues.map((issue) => issue.id),
            fixtureDir: path.relative(scratchRoot, fixtureDir),
        });
    }

    results.push({
        subpath,
        mode: 'fidelity',
        status: fidelity.ok ? 'PASS' : 'FAIL',
        fidelity,
    });
}

// --- 4. Report -----------------------------------------------------------------------------

console.log(
    `\nverify-public-types: ${pkg.name}@${pkg.version} against TypeScript ${installedTsVersion}`,
);
console.log(`Scratch dir: ${scratchRoot}\n`);

const modeRows = results.filter((row) => row.mode !== 'fidelity');
const subpathWidth = Math.max(8, ...modeRows.map((row) => row.subpath.length));
console.log(
    `${'SUBPATH'.padEnd(subpathWidth)}  ${'FIDELITY'.padEnd(10)}  ${'BUNDLER'.padEnd(20)}  NODENEXT`,
);
console.log('-'.repeat(subpathWidth + 50));

let failures = 0;
for (const { subpath } of selected) {
    const fidelityRow = results.find(
        (row) => row.subpath === subpath && row.mode === 'fidelity',
    );
    const bundlerRow = results.find(
        (row) => row.subpath === subpath && row.mode === 'bundler',
    );
    const nodenextRow = results.find(
        (row) => row.subpath === subpath && row.mode === 'nodenext',
    );
    console.log(
        `${subpath.padEnd(subpathWidth)}  ${fidelityRow.status.padEnd(10)}  ${bundlerRow.status.padEnd(20)}  ${nodenextRow.status}`,
    );
    for (const row of [fidelityRow, bundlerRow, nodenextRow]) {
        if (row.status === 'FAIL' || row.status === 'EXCEPTION_STALE') failures++;
    }
}

console.log(
    '\nLegend: PASS (clean) | PASS_WITH_EXCEPTION (matches an allow-listed upstream issue) |',
);
console.log(
    '        FAIL (unexpected/regressed diagnostic) | EXCEPTION_STALE (allow-listed issue no',
);
console.log(
    '        longer reproduces - its removal condition is presumably met; trim the metadata).\n',
);

for (const row of modeRows) {
    if (row.status === 'PASS_WITH_EXCEPTION') {
        console.log(
            `  ${row.subpath} [${row.mode}] - known-external: ${row.diagnosticCodes.join(', ')}`,
        );
    }
    if (row.status === 'FAIL') {
        console.log(`  ${row.subpath} [${row.mode}] - FAIL, unexpected diagnostics:`);
        for (const diagnostic of row.unexpected) {
            const marker = diagnostic.file.startsWith('@cratis/components/')
                ? ' <-- Cratis-owned'
                : '';
            console.log(
                `      ${diagnostic.code} ${diagnostic.file}:${diagnostic.line}${marker}`,
            );
            console.log(`        ${diagnostic.message.slice(0, 200)}`);
        }
        console.log(`      fixture: ${row.fixtureDir}`);
    }
    if (row.status === 'EXCEPTION_STALE') {
        console.log(
            `  ${row.subpath} [${row.mode}] - EXCEPTION_STALE: ${row.staleIssues.join(', ')} no longer reproduce. ` +
                'Remove the matching entry from verify-public-types.exceptions.json.',
        );
    }
}
for (const row of results.filter((r) => r.mode === 'fidelity' && r.status === 'FAIL')) {
    console.log(`  ${row.subpath} [fidelity] - FAIL:`);
    for (const problem of row.fidelity.problems) console.log(`      ${problem}`);
}

const ownRegressions = modeRows.flatMap((row) => row.ownDeclarationRegressions ?? []);
if (ownRegressions.length > 0) {
    console.error(
        `\n${ownRegressions.length} diagnostic(s) originate in Components' OWN packed declarations ` +
            '(@cratis/components/*). These are never an allowed exception - fix the source.',
    );
}

if (reportPath) {
    writeFileSync(
        reportPath,
        JSON.stringify({ package: pkg.name, version: pkg.version, typeScriptVersion: installedTsVersion, results }, null, 4),
    );
    console.log(`\nMachine-readable report written to ${reportPath}`);
}

if (keepFixtures) {
    console.log(`\n--keep-fixtures: scratch dir retained at ${scratchRoot}`);
} else {
    removeScratch();
}

if (failures > 0) {
    console.error(
        `\n${failures} check(s) failed across ${selected.length} subpath(s). See https://github.com/Cratis/Components/issues/176`,
    );
    process.exit(1);
}

console.log(
    `\nAll ${selected.length} public JS subpath(s) verified against packed declarations with TypeScript ${installedTsVersion}.`,
);
