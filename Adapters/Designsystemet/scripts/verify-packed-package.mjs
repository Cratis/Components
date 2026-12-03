// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseNpmPackResult } from '../../../scripts/lib/parse-npm-pack-result.mjs';
import { getTypeScriptCompiler } from '../../../scripts/lib/typescript-compiler.mjs';
import {
    isOwnedDeclarationDiagnostic,
    matchesExternalIssue,
    matchesPairedOwnedCascade,
} from '../../../Source/scripts/lib/public-type-exceptions.mjs';

const packageDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repositoryDirectory = path.resolve(packageDirectory, '../..');
let repositoryVersion;
try {
    repositoryVersion = JSON.parse(
        readFileSync(path.join(repositoryDirectory, 'Source/package.json'), 'utf8'),
    ).version;
} catch (error) {
    throw new Error('Could not read the repository release version.', { cause: error });
}
const temporary = mkdtempSync(path.join(os.tmpdir(), 'cratis-designsystemet-package-'));

const run = (command, arguments_, cwd = packageDirectory) => {
    const result = spawnSync(command, arguments_, { cwd, encoding: 'utf8' });
    if (result.status !== 0) {
        throw new Error(
            `${command} ${arguments_.join(' ')} failed:\n${result.stdout}${result.stderr}`,
        );
    }
    return result.stdout;
};

const link = (source, target) => {
    mkdirSync(path.dirname(target), { recursive: true });
    symlinkSync(source, target, 'dir');
};

try {
    const packed = parseNpmPackResult(
        run('npm', ['pack', '--json', '--pack-destination', temporary]),
        '@cratis/components.designsystemet',
    );
    const fileNames = new Set(packed.files.map((file) => file.path));
    for (const required of [
        'dist/index.js',
        'dist/index.d.ts',
        'README.md',
        'CONFORMANCE.md',
        'THIRD_PARTY_NOTICES.md',
        'LICENSE',
        'package.json',
    ]) {
        if (!fileNames.has(required)) {
            throw new Error(`Packed archive is missing '${required}'.`);
        }
    }
    const forbiddenArchiveEntries = [...fileNames].filter((file) =>
        /(?:^|\/)(?:src|for_|scripts|node_modules|coverage|\.yarn)(?:\/|$)|(?:vitest|tsconfig|\.tsbuildinfo|package-lock)/u.test(
            file,
        ),
    );
    if (forbiddenArchiveEntries.length > 0) {
        throw new Error(
            `Packed archive contains source, tests, tooling, or vendor content: ${forbiddenArchiveEntries.join(', ')}.`,
        );
    }

    const archive = path.join(temporary, packed.filename);
    const unpacked = path.join(temporary, 'unpacked');
    mkdirSync(unpacked);
    run('tar', ['-xzf', archive, '-C', unpacked]);
    const unpackedPackage = path.join(unpacked, 'package');

    const corePacked = parseNpmPackResult(
        run(
            'npm',
            [
                'pack',
                '--json',
                '--ignore-scripts',
                '--silent',
                '--pack-destination',
                temporary,
            ],
            path.join(repositoryDirectory, 'Source'),
        ),
        '@cratis/components',
    );
    const coreArchive = path.join(temporary, corePacked.filename);
    const unpackedCore = path.join(temporary, 'unpacked-core');
    mkdirSync(unpackedCore);
    run('tar', ['-xzf', coreArchive, '-C', unpackedCore]);
    const unpackedCorePackage = path.join(unpackedCore, 'package');
    const corePackageJson = JSON.parse(
        readFileSync(path.join(unpackedCorePackage, 'package.json'), 'utf8'),
    );
    const packageJson = JSON.parse(
        readFileSync(path.join(unpackedPackage, 'package.json'), 'utf8'),
    );

    const expectedPeers = {
        '@cratis/components': '>=4 <5',
        '@digdir/designsystemet-css': '>=1.24 <2',
        '@digdir/designsystemet-react': '>=1.24 <2',
        react: '^19.0.0',
        'react-dom': '^19.0.0',
    };
    if (JSON.stringify(packageJson.peerDependencies) !== JSON.stringify(expectedPeers)) {
        throw new Error(
            'Packed peer dependencies are not the exact bounded adapter policy.',
        );
    }
    if (packageJson.dependencies && Object.keys(packageJson.dependencies).length > 0) {
        throw new Error(
            'Renderer vendors and Components must never be runtime dependencies.',
        );
    }
    if (
        packageJson.version !== repositoryVersion ||
        Object.hasOwn(packageJson, 'cratisIndependentVersion') ||
        packageJson.cratisUiAbi !== 1
    ) {
        throw new Error(
            'The adapter must share the repository release version while keeping renderer ABI major 1 explicit.',
        );
    }

    // The runtime is split into internal modules; only `index` is reachable through `exports`.
    const runtime = [...fileNames]
        .filter((file) => file.startsWith('dist/') && file.endsWith('.js'))
        .map((file) => readFileSync(path.join(unpackedPackage, file), 'utf8'))
        .join('\n');
    for (const requiredImport of [
        '@digdir/designsystemet-react',
        '@cratis/components/',
        'react/jsx-runtime',
    ]) {
        if (!runtime.includes(requiredImport)) {
            throw new Error(
                `Runtime does not retain expected external import '${requiredImport}'.`,
            );
        }
    }
    for (const bundledSignature of [
        'ds-button',
        'ds-field',
    ]) {
        if (runtime.includes(bundledSignature)) {
            throw new Error(
                `Runtime appears to bundle vendor code: '${bundledSignature}'.`,
            );
        }
    }

    // Internal module declarations ship alongside `dist/index.d.ts` but are unreachable through
    // the package `exports` map, which exposes only the root entry.
    if (JSON.stringify(Object.keys(packageJson.exports)) !== JSON.stringify(['./package.json', '.'])) {
        throw new Error('Only the root entry may be exported; internal modules must stay private.');
    }
    const declarations = readFileSync(
        path.join(unpackedPackage, 'dist/index.d.ts'),
        'utf8',
    );
    for (const forbidden of [
        /\bany\b/u,
        /@digdir\//u,
        /Ds(?:Button|Card|Field|Input|Label|Spinner|Textarea|Tooltip)/u,
        /export\s+(?:type|interface|class|function|default)\b/u,
    ]) {
        if (forbidden.test(declarations)) {
            throw new Error(`Public declarations contain forbidden '${forbidden}'.`);
        }
    }
    const exportedValues = declarations.match(/export\s+declare\s+const\s+/gu) ?? [];
    if (
        exportedValues.length !== 1 ||
        !/export declare const designsystemetUiLibrary: CratisPresentationUiLibrary;/u.test(
            declarations,
        )
    ) {
        throw new Error(
            'Public declarations must expose exactly one stable presentation UiLibrary value.',
        );
    }

    const nodeModules = path.join(temporary, 'node_modules');
    link(unpackedPackage, path.join(nodeModules, '@cratis/components.designsystemet'));
    link(unpackedCorePackage, path.join(nodeModules, '@cratis/components'));
    for (const dependency of ['react', 'react-dom']) {
        link(
            path.join(repositoryDirectory, 'node_modules', dependency),
            path.join(nodeModules, dependency),
        );
        link(
            path.join(repositoryDirectory, 'node_modules/@types', dependency),
            path.join(nodeModules, '@types', dependency),
        );
    }
    for (const dependency of ['arc', 'arc.react', 'fundamentals']) {
        link(
            path.join(repositoryDirectory, 'node_modules/@cratis', dependency),
            path.join(nodeModules, '@cratis', dependency),
        );
    }
    for (const dependency of ['reflect-metadata', 'tsyringe', '@internationalized/date', 'allotment', 'framer-motion', 'intl-messageformat', 'react-aria', 'react-aria-components', 'react-icons', 'react-stately', 'ts-deepmerge']) {
        link(
            path.join(repositoryDirectory, 'node_modules', dependency),
            path.join(nodeModules, dependency),
        );
    }
    for (const dependency of ['designsystemet-react', 'designsystemet-css']) {
        link(
            path.join(repositoryDirectory, 'node_modules/@digdir', dependency),
            path.join(nodeModules, '@digdir', dependency),
        );
    }

    writeFileSync(
        path.join(temporary, 'runtime.mjs'),
        "const api = await import('@cratis/components.designsystemet');\n" +
            "if (Object.keys(api).join(',') !== 'designsystemetUiLibrary') throw new Error('Packed runtime must export only designsystemetUiLibrary.');\n" +
            "if (api.designsystemetUiLibrary.id !== 'cratis-designsystemet') throw new Error('Packed manifest did not load with explicit peers.');\n",
    );
    run(process.execPath, ['runtime.mjs'], temporary);

    writeFileSync(
        path.join(temporary, 'fixture.ts'),
        "import { designsystemetUiLibrary } from '@cratis/components.designsystemet';\nvoid designsystemetUiLibrary;\n",
    );
    writeFileSync(
        path.join(temporary, 'jsx-shim.d.ts'),
        "import type { ReactElement } from 'react';\ndeclare global { namespace JSX { type Element = ReactElement; } }\nexport {};\n",
    );
    const { path: typescript, version: compilerVersion } = getTypeScriptCompiler();
    run(
        process.execPath,
        [
            path.join(repositoryDirectory, 'Source/scripts/verify-public-types.mjs'),
            '--only',
            './renderer',
        ],
        path.join(repositoryDirectory, 'Source'),
    );

    const exceptionMetadata = JSON.parse(
        readFileSync(
            path.join(
                repositoryDirectory,
                'Source/scripts/verify-public-types.exceptions.json',
            ),
            'utf8',
        ),
    );
    const parseDiagnostics = (stdout) => {
        const diagnosticLine = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/u;
        return stdout
            .split(/\r?\n/u)
            .map((line) => line.match(diagnosticLine))
            .filter(Boolean)
            .map((match) => {
                const [, rawFile, lineNo, , code, message] = match;
                const absolute = path.resolve(rawFile);
                const marker = `${path.sep}node_modules${path.sep}`;
                const lastNodeModules = absolute.lastIndexOf(marker);
                let file;
                if (lastNodeModules >= 0) {
                    file = absolute
                        .slice(lastNodeModules + marker.length)
                        .split(path.sep)
                        .join('/');
                } else if (absolute.startsWith(`${unpackedCorePackage}${path.sep}`)) {
                    file = `@cratis/components/${path
                        .relative(unpackedCorePackage, absolute)
                        .split(path.sep)
                        .join('/')}`;
                } else {
                    file = path.relative(temporary, absolute).split(path.sep).join('/');
                }
                return { code, file, line: Number(lineNo), message };
            });
    };

    for (const resolution of ['bundler', 'nodenext']) {
        const result = spawnSync(
            process.execPath,
            [
                typescript,
                '--ignoreConfig',
                '--noEmit',
                '--strict',
                '--skipLibCheck',
                'false',
                '--target',
                'ES2022',
                '--module',
                resolution === 'bundler' ? 'ESNext' : 'NodeNext',
                '--moduleResolution',
                resolution,
                '--jsx',
                'react-jsx',
                '--lib',
                'ESNext,DOM,DOM.Iterable',
                'fixture.ts',
                'jsx-shim.d.ts',
            ],
            { cwd: temporary, encoding: 'utf8' },
        );
        const diagnostics = parseDiagnostics(result.stdout ?? '');
        if (result.status !== 0 && diagnostics.length === 0) {
            throw new Error(
                `Strict ${resolution} consumer failed without parseable diagnostics:\n${result.stdout}${result.stderr}`,
            );
        }
        const covered = (diagnostic) =>
            exceptionMetadata.upstreamIssues.some((issue) =>
                issue.resolutionModes.includes(resolution) &&
                (matchesExternalIssue(diagnostic, issue, corePackageJson.name) ||
                    matchesPairedOwnedCascade(
                        diagnostic,
                        issue,
                        diagnostics,
                        corePackageJson.name,
                    )),
            );
        const unexpected = diagnostics.filter((diagnostic) => !covered(diagnostic));
        if (unexpected.length > 0) {
            throw new Error(
                `Strict ${resolution} consumer produced unexpected diagnostics:\n${unexpected
                    .map(
                        (diagnostic) =>
                            `${diagnostic.file}:${diagnostic.line} ${diagnostic.code} ${diagnostic.message}`,
                    )
                    .join('\n')}`,
            );
        }
        if (
            diagnostics.some((diagnostic) =>
                isOwnedDeclarationDiagnostic(diagnostic, packageJson.name),
            )
        ) {
            throw new Error(
                `Strict ${resolution} consumer reported a declaration owned by ${packageJson.name}.`,
            );
        }
    }

    console.log(
        `Verified ${packageJson.name}@${packageJson.version}: archive boundaries, external vendor peers, ` +
            `packed Core runtime import, one hygienic UiLibrary declaration, and strict TypeScript ${compilerVersion} Bundler/NodeNext consumers with bounded upstream exceptions.`,
    );
} finally {
    rmSync(temporary, { recursive: true, force: true });
}
