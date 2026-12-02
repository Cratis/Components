// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getTypeScriptCompiler } from '../../../../scripts/lib/typescript-compiler.mjs';

const sourceDir = fileURLToPath(new URL('../../../', import.meta.url));
const repositoryDir = path.resolve(sourceDir, '..');

/** The TypeScript version the verifier will find, so fixture metadata is captured against it. */
export const installedTypeScriptVersion = (getTypeScriptCompiler() as { version: string }).version;

/** An `exports` subpath the fixture package does not declare: a run that gets this far has accepted the metadata. */
export const unexportedSubpath = './NotExported';

export const acceptedMessage = `--only ${unexportedSubpath} does not match any exports subpath.`;

/** Installed package versions the fixture metadata pins against. */
const installedPackages: Record<string, string> = {
    '@fixture/upstream': '1.2.3',
    '@fixture/via': '4.5.6',
};

const fixturePackage = {
    name: '@cratis/components',
    version: '0.0.0-spec',
    module: 'dist/esm/index.js',
    exports: {
        '.': { types: './dist/esm/index.d.ts', import: './dist/esm/index.js' },
        './Widget': { types: './dist/esm/Widget/index.d.ts', import: './dist/esm/Widget/index.js' },
        './Gadget': { types: './dist/esm/Gadget/index.d.ts', import: './dist/esm/Gadget/index.js' },
        './styles.css': './dist/esm/styles.css',
        './package.json': './package.json',
    },
};

export type UpstreamPackage = { name?: string; version?: string; via?: string };

export type OwnedCascade = {
    messagePattern?: string;
    rootCauseFilePrefix?: string;
    rootCauseDiagnosticCodes?: string[];
};

export type UpstreamIssue = {
    id?: string;
    upstreamPackages?: UpstreamPackage[];
    resolutionModes?: string[];
    diagnosticCodes?: string[];
    diagnosticCodesByTypeScriptVersion?: Record<string, string[]>;
    filePrefixes?: string[];
    messagePatterns?: string[];
    ownedCascades?: OwnedCascade[];
};

export type SubpathException = { subpath: string; resolutionModes?: Record<string, string[]> };

export type ExceptionMetadata = {
    typeScriptVersions: string[];
    upstreamIssues?: UpstreamIssue[];
    exceptions?: SubpathException[];
};

export const reviewedUpstream: UpstreamPackage = { name: '@fixture/upstream', version: '1.2.3', via: '@fixture/via@4.5.6' };

export const reviewedCascade: OwnedCascade = {
    messagePattern: "'@fixture/upstream'",
    rootCauseFilePrefix: '@fixture/upstream/',
    rootCauseDiagnosticCodes: ['TS2834'],
};

export const reviewedIssue: UpstreamIssue = {
    id: 'reviewed-issue',
    upstreamPackages: [reviewedUpstream],
    resolutionModes: ['bundler', 'nodenext'],
    diagnosticCodes: ['TS2305', 'TS2834'],
    diagnosticCodesByTypeScriptVersion: { [installedTypeScriptVersion]: ['TS2305'] },
    filePrefixes: ['@fixture/upstream/'],
    messagePatterns: ["'@fixture/upstream'"],
    ownedCascades: [reviewedCascade],
};

export const reviewedException: SubpathException = {
    subpath: './Widget',
    resolutionModes: { bundler: ['reviewed-issue'], nodenext: ['reviewed-issue'] },
};

/** Metadata that passes every review rule, with the given sections replaced. */
export const metadataWith = (changes: Partial<ExceptionMetadata> = {}): ExceptionMetadata => ({
    typeScriptVersions: [installedTypeScriptVersion],
    upstreamIssues: [reviewedIssue],
    exceptions: [reviewedException],
    ...changes,
});

/** Reviewed metadata whose single upstream issue has the given fields replaced; `undefined` removes a field. */
export const withIssue = (changes: UpstreamIssue) => metadataWith({ upstreamIssues: [{ ...reviewedIssue, ...changes }] });

export const withUpstream = (changes: UpstreamPackage) => withIssue({ upstreamPackages: [{ ...reviewedUpstream, ...changes }] });

export const withCascade = (changes: OwnedCascade) => withIssue({ ownedCascades: [{ ...reviewedCascade, ...changes }] });

export const withException = (changes: Partial<SubpathException>) => metadataWith({ exceptions: [{ ...reviewedException, ...changes }] });

const writeJson = (file: string, value: unknown) => {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(value, null, 4));
};

/**
 * Lays out a copy of the verifier next to a fixture package and a fixture `node_modules`, so the real
 * script reads the given exception metadata without touching the repository or packing anything.
 */
const createWorkspace = (metadata: ExceptionMetadata) => {
    const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'verify-public-types-spec-')));
    const packageDir = path.join(root, 'Source');
    cpSync(path.join(sourceDir, 'scripts', 'verify-public-types.mjs'), path.join(packageDir, 'scripts', 'verify-public-types.mjs'));
    cpSync(path.join(sourceDir, 'scripts', 'lib'), path.join(packageDir, 'scripts', 'lib'), { recursive: true });
    cpSync(path.join(repositoryDir, 'scripts', 'lib'), path.join(root, 'scripts', 'lib'), { recursive: true });
    writeJson(path.join(packageDir, 'package.json'), fixturePackage);
    writeJson(path.join(packageDir, 'scripts', 'verify-public-types.exceptions.json'), metadata);
    mkdirSync(path.join(packageDir, 'dist', 'esm'), { recursive: true });

    const nodeModules = path.join(root, 'node_modules');
    mkdirSync(nodeModules);
    for (const compiler of ['@typescript', 'typescript']) {
        symlinkSync(path.join(repositoryDir, 'node_modules', compiler), path.join(nodeModules, compiler), 'dir');
    }
    for (const [name, version] of Object.entries(installedPackages)) {
        writeJson(path.join(nodeModules, ...name.split('/'), 'package.json'), { name, version });
    }
    return { root, packageDir };
};

export type VerifierRun = { exitCode: number; stdout: string; stderr: string };

/** Runs the verifier against the metadata, selecting a subpath that is not exported so nothing is ever packed. */
export const verifyWith = (metadata: ExceptionMetadata): Promise<VerifierRun> => {
    const { root, packageDir } = createWorkspace(metadata);
    return new Promise((resolve) => {
        execFile(
            process.execPath,
            [path.join(packageDir, 'scripts', 'verify-public-types.mjs'), '--only', unexportedSubpath],
            { cwd: packageDir, encoding: 'utf8', timeout: 30_000 },
            (error, stdout, stderr) => {
                rmSync(root, { recursive: true, force: true });
                const exitCode = error ? (typeof error.code === 'number' ? error.code : -1) : 0;
                resolve({ exitCode, stdout, stderr });
            },
        );
    });
};
