// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { computeApiSurface } from '../lib/api-surface.mjs';

const directories: string[] = [];

afterEach(() => {
    for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

// The real path, so installed packages resolve inside the package even where the temporary
// directory is reached through a symbolic link.
const temporaryDirectory = (prefix: string) => {
    const directory = realpathSync(mkdtempSync(path.join(os.tmpdir(), prefix)));
    directories.push(directory);
    return directory;
};

const writeFiles = (directory: string, files: Record<string, string>) => {
    for (const [file, text] of Object.entries(files)) {
        mkdirSync(path.dirname(path.join(directory, file)), { recursive: true });
        writeFileSync(path.join(directory, file), text);
    }
};

const installedPackages = {
    'node_modules/@example/external/package.json': JSON.stringify({ name: '@example/external', types: './index.d.ts' }),
    'node_modules/@example/external/index.d.ts':
        'export interface Shared { id: string; }\nexport declare const value: number;\nexport default value;\n',
    'node_modules/plain/package.json': JSON.stringify({ name: 'plain', types: './index.d.ts' }),
    'node_modules/plain/index.d.ts': 'export declare class Plain { }\n',
};

/** A package with one `./Example` subpath declared by `declarations`, by default with two installed packages. */
const surfaceOf = (declarations: string, files: Record<string, string> = {}, installed = true) => {
    const packageDir = temporaryDirectory('api-surface-re-exports-');
    writeFiles(packageDir, {
        'package.json': JSON.stringify({
            name: 'example', exports: { './Example': { types: './dist/Example.d.ts', import: './dist/Example.js' } },
        }),
        'dist/Example.d.ts': declarations,
        ...(installed ? installedPackages : {}),
        ...files,
    });
    return computeApiSurface(packageDir)['./Example'];
};

const aliasForms = [
    ['a default import', "import V from '@example/external';\nexport { V };\n", 'V', 're-export of @example/external#default'],
    ['a namespace import', "import * as N from '@example/external';\nexport { N };\n", 'N', 're-export of @example/external#*'],
    ['a namespace export', "export * as N from '@example/external';\n", 'N', 're-export of @example/external#*'],
    ['a renamed import', "import { Shared as S } from '@example/external';\nexport { S };\n", 'S', 're-export of @example/external#Shared'],
    ['a renamed export', "export { Shared as Other } from '@example/external';\n", 'Other', 're-export of @example/external#Shared'],
    ['a type-only export', "export type { Shared } from '@example/external';\n", 'Shared', 're-export of type @example/external#Shared'],
    ['a type-only import exported again', "import type { Shared } from '@example/external';\nexport { Shared };\n", 'Shared', 're-export of type @example/external#Shared'],
];

describe('when describing re-exports of other packages', () => {
    it.each(aliasForms)('should record %s by package and imported name', (_, declarations, name, expected) => {
        expect(surfaceOf(declarations)[name]).toBe(expected);
    });

    it.each(aliasForms)('should record %s the same way when the package is not installed', (_, declarations, name, expected) => {
        expect(surfaceOf(declarations, {}, false)[name]).toBe(expected);
    });

    it.each([
        ['a star export of an unscoped package', "export * from 'plain';\n", 'Plain', 're-export of plain#Plain'],
        ['a type-only star export', "export type * from '@example/external';\n", 'value', 're-export of type @example/external#value'],
    ])('should record %s by the package it is installed in', (_, declarations, name, expected) => {
        expect(surfaceOf(declarations)[name]).toBe(expected);
    });

    it('should record a package reached through an internal star export by the package it is installed in', () => {
        const surface = surfaceOf("export * from './inner';\n", { 'dist/inner.d.ts': "export * from '@example/external';\n" });
        expect(surface).toEqual({
            Shared: 're-export of @example/external#Shared',
            value: 're-export of @example/external#value',
        });
    });

    it('should describe a declaration merged across the package and an installed package by its text', () => {
        const surface = surfaceOf(
            "export * from '@example/external';\ndeclare module '@example/external' { interface Shared { extra: string; } }\n",
        );
        expect(surface.Shared).toBe('export interface Shared { id: string; } | interface Shared { extra: string; }');
        expect(surface.value).toBe('re-export of @example/external#value');
    });

    it('should treat an absolute specifier inside the package as internal', () => {
        const packageDir = temporaryDirectory('api-surface-absolute-');
        writeFiles(packageDir, {
            'package.json': JSON.stringify({
                name: 'example', exports: { './Example': { types: './dist/Example.d.ts', import: './dist/Example.js' } },
            }),
            'dist/Widget.d.ts': 'export declare class Widget { }\n',
            'dist/Example.d.ts': `export { Widget } from '${path.join(packageDir, 'dist', 'Widget')}';\n`,
        });
        expect(computeApiSurface(packageDir)['./Example'].Widget).toBe('export declare class Widget { }');
    });

    it.each([
        ['a star export', (file: string) => `export * from '${file}';\n`],
        ['a named export', (file: string) => `export { Outside } from '${file}';\n`],
    ])('should refuse %s declared outside the package and outside node_modules', (_, declarations) => {
        const outside = temporaryDirectory('api-surface-outside-');
        writeFiles(outside, { 'x.d.ts': 'export declare class Outside { }\n' });
        expect(() => surfaceOf(declarations(path.join(outside, 'x')))).toThrow(
            `An export is declared outside the package and outside node_modules: ${path.join(outside, 'x.d.ts')}`,
        );
    });
});
