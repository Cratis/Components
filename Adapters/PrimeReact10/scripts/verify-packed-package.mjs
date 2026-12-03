// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import {
    mkdirSync,
    mkdtempSync,
    readdirSync,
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
const temporary = mkdtempSync(path.join(os.tmpdir(), 'cratis-primereact10-package-'));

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
        '@cratis/components.primereact10',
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
        primereact: '>=10.9.9 <11',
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
    const serializedPackage = JSON.stringify(packageJson);
    for (const forbidden of [
        '@primereact/core',
        '@primereact/ui',
        '@primeuix/',
        '@primeui/',
        'LicenseRef-PrimeUI',
        'license-configured',
        'VITE_PRIMEUI_LICENSE_KEY',
    ]) {
        if (serializedPackage.includes(forbidden)) {
            throw new Error(
                `Packed metadata contains PrimeReact 11 marker '${forbidden}'.`,
            );
        }
    }
    const publishedDocumentation = [
        'README.md',
        'CONFORMANCE.md',
        'THIRD_PARTY_NOTICES.md',
        'LICENSE',
    ]
        .map((file) => readFileSync(path.join(unpackedPackage, file), 'utf8'))
        .join('\n');
    for (const forbidden of [
        '# PrimeReact 11 adapter',
        'PrimeReact 11 adapter for',
        'PrimeReact 10 is not part of this adapter',
        'PrimeReact 10 is not included or exercised',
        '@primereact/core',
        '@primereact/ui',
        '@primeuix/',
        'LicenseRef-PrimeUI',
        'license-configured',
        'VITE_PRIMEUI_LICENSE_KEY',
        'primeReactUiLibrary',
        '# `@cratis/components.primereact`',
        'npm install @cratis/components.primereact @cratis/components',
    ]) {
        if (publishedDocumentation.includes(forbidden)) {
            throw new Error(
                `Packed documentation contains PrimeReact 11 marker '${forbidden}'.`,
            );
        }
    }
    const expectedLicense = { spdx: 'MIT', requiresKey: false };
    if (JSON.stringify(packageJson.cratis?.license) !== JSON.stringify(expectedLicense)) {
        throw new Error('Packed static metadata does not preserve the MIT policy.');
    }

    // The runtime is split into per-slot modules, so the retained-import and bundling checks cover every emitted module.
    const runtimeDirectory = path.join(unpackedPackage, 'dist');
    const runtime = readdirSync(runtimeDirectory)
        .filter((file) => file.endsWith('.js'))
        .sort()
        .map((file) => readFileSync(path.join(runtimeDirectory, file), 'utf8'))
        .join('\n');
    for (const requiredImport of [
        'primereact/api/api.cjs.js',
        'primereact/button/button.cjs.js',
        'primereact/card/card.cjs.js',
        'primereact/checkbox/checkbox.cjs.js',
        'primereact/inputswitch/inputswitch.cjs.js',
        'primereact/inputtext/inputtext.cjs.js',
        'primereact/inputtextarea/inputtextarea.cjs.js',
        'primereact/progressbar/progressbar.cjs.js',
        'primereact/radiobutton/radiobutton.cjs.js',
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
        '@primereact/',
        '@primeui/license-manager',
        '@primeuix/',
        'showInvalidLicenseBanner',
        'function verifyLicense',
        'Invalid PrimeUI License',
        'VITE_PRIMEUI_LICENSE_KEY',
        'primeui.store/primeui',
    ]) {
        if (runtime.includes(bundledSignature)) {
            throw new Error(
                `Runtime appears to bundle vendor code: '${bundledSignature}'.`,
            );
        }
    }

    const declarationNames = [...fileNames]
        .filter((file) => file.endsWith('.d.ts'))
        .map((file) => path.basename(file))
        .sort();
    if (
        JSON.stringify(declarationNames) !==
        JSON.stringify([
            'button.d.ts',
            'buttonAppearance.d.ts',
            'choice.d.ts',
            'choiceControls.d.ts',
            'choiceState.d.ts',
            'choiceTypes.d.ts',
            'index.d.ts',
            'paginator.d.ts',
            'paginatorLabels.d.ts',
            'progress.d.ts',
            'shared.d.ts',
            'surface.d.ts',
            'textFields.d.ts',
        ])
    ) {
        throw new Error(`Unexpected declaration files: ${declarationNames.join(', ')}.`);
    }
    const declarations = readFileSync(
        path.join(unpackedPackage, 'dist/index.d.ts'),
        'utf8',
    );
    for (const forbidden of [
        /\bany\b/u,
        /from\s+['"](?:@primereact|@primeui|@primeuix|primereact)(?:\/|['"])/u,
        /export\s+(?:type|class|function|default)\b/u,
    ]) {
        if (forbidden.test(declarations)) {
            throw new Error(`Public declarations contain forbidden '${forbidden}'.`);
        }
    }
    const exportedValues = declarations.match(/export\s+declare\s+const\s+/gu) ?? [];
    if (
        exportedValues.length !== 1 ||
        !/export declare const primeReact10UiLibrary: CratisPresentationUiLibrary;/u.test(
            declarations,
        )
    ) {
        throw new Error(
            'Public declarations must expose exactly one stable presentation UiLibrary value.',
        );
    }
    for (const forbidden of ['license-configured', 'PrimeUI', 'primereact/api']) {
        if (declarations.includes(forbidden)) {
            throw new Error(`Public declarations contain forbidden '${forbidden}'.`);
        }
    }

    const nodeModules = path.join(temporary, 'node_modules');
    link(unpackedPackage, path.join(nodeModules, '@cratis/components.primereact10'));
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
    // The paginator imports the Core root, whose runtime graph needs these Core dependencies.
    for (const dependency of ['reflect-metadata', 'tsyringe', '@internationalized/date', 'allotment', 'framer-motion', 'intl-messageformat', 'react-aria', 'react-aria-components', 'react-icons', 'ts-deepmerge']) {
        link(
            path.join(repositoryDirectory, 'node_modules', dependency),
            path.join(nodeModules, dependency),
        );
    }
    link(
        path.join(packageDirectory, 'node_modules/primereact'),
        path.join(nodeModules, 'primereact'),
    );

    writeFileSync(
        path.join(temporary, 'runtime.mjs'),
        "const api = await import('@cratis/components.primereact10');\n" +
            "if (Object.keys(api).join(',') !== 'primeReact10UiLibrary') throw new Error('Packed runtime must export only primeReact10UiLibrary.');\n" +
            "if (api.primeReact10UiLibrary.id !== 'cratis-primereact10') throw new Error('Packed manifest did not load with explicit peers.');\n",
    );
    run(process.execPath, ['runtime.mjs'], temporary);

    writeFileSync(
        path.join(temporary, 'fixture.ts'),
        "import { primeReact10UiLibrary } from '@cratis/components.primereact10';\nvoid primeReact10UiLibrary;\n",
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
