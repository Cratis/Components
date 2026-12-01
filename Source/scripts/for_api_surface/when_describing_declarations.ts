// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { computeApiSurface } from '../lib/api-surface.mjs';

let packageDir: string;

const typed = (name: string) => ({ types: `./dist/${name}.d.ts`, import: `./dist/${name}.js` });

const writePackage = (files: Record<string, string>, exports: Record<string, unknown> = { './Example': typed('Example') }) => {
    writeFileSync(path.join(packageDir, 'package.json'), JSON.stringify({ name: 'example', exports }));
    mkdirSync(path.join(packageDir, 'dist'), { recursive: true });
    for (const [file, text] of Object.entries(files)) writeFileSync(path.join(packageDir, 'dist', file), text);
};

const exampleSurface = (declarations: string, files: Record<string, string> = {}) => {
    writePackage({ 'Example.d.ts': declarations, ...files });
    return computeApiSurface(packageDir)['./Example'];
};

describe('when describing declarations', () => {
    beforeEach(() => {
        packageDir = mkdtempSync(path.join(os.tmpdir(), 'api-surface-declarations-'));
    });
    afterEach(() => rmSync(packageDir, { recursive: true, force: true }));

    it('should sort subpaths and export names ordinally', () => {
        writePackage(
            { 'Example.d.ts': 'export declare const b: number;\nexport declare const A: number;\nexport declare const _: number;\nexport declare const a: number;\n' },
            { './b': typed('Example'), './A': typed('Example'), './a': typed('Example') },
        );
        const surface = computeApiSurface(packageDir);
        expect(Object.keys(surface)).toEqual(['./A', './a', './b']);
        expect(Object.keys(surface['./a'])).toEqual(['A', '_', 'a', 'b']);
        expect(surface['./a'].b).toBe('b: number');
    });

    it('should drop comments and collapse whitespace', () => {
        const surface = exampleSurface('/** Documented. */\nexport interface P {\n    // A comment.\n    a: string;\n\n    b:   number;\n}\n');
        expect(surface.P).toBe('export interface P { a: string; b: number; }');
    });

    it('should print array, rest and optional destructured parameters as props', () => {
        const surface = exampleSurface(
            'export interface P { a: string; }\n' +
            'export declare function f([x, y]: [number, number], ...[z]: string[]): void;\n' +
            'export declare const g: ({ a }?: P) => void;\n',
        );
        expect(surface.f).toBe('export declare function f(props: [ number, number ], ...props: string[]): void;');
        expect(surface.g).toBe('g: (props?: P) => void');
    });

    it('should describe a declaration file without module syntax as having no exports', () => {
        expect(exampleSurface('declare const x: number;\n')).toEqual({});
    });

    it('should not mark a type re-exported as a type only', () => {
        expect(exampleSurface("export type { I } from './i';\n", { 'i.d.ts': 'export interface I { a: string; }\n' }).I)
            .toBe('export interface I { a: string; }');
    });

    it("should not mark a module's own value export as type-only when a type-only star export also provides it", () => {
        const surface = exampleSurface("export declare class W { }\nexport type * from './w';\n", {
            'w.d.ts': 'export declare class W { }\nexport declare class V { }\n',
        });
        expect(surface).toEqual({ V: '(type-only) export declare class V { }', W: 'export declare class W { }' });
    });

    it('should describe a namespace re-export of the module itself as a cycle', () => {
        expect(exampleSurface("export * as Self from './Example';\nexport declare const x: number;\n")).toEqual({
            Self: 'namespace { (cycle): ; }',
            x: 'x: number',
        });
    });

    it('should describe the same internal module in full each time it is re-exported as a namespace', () => {
        const surface = exampleSurface("export * as A from './inner';\nexport * as B from './inner';\n", {
            'inner.d.ts': 'export declare const a: number;\n',
        });
        expect(surface).toEqual({ A: 'namespace { a: a: number; }', B: 'namespace { a: a: number; }' });
    });

    it('should fail on an export that resolves to no declaration', () => {
        expect(() => exampleSurface("export { Missing } from './missing';\n"))
            .toThrow("The export './Example#Missing' does not resolve to a declaration.");
    });

    it('should fail when a declaration entry is missing', () => {
        writePackage({ 'Example.d.ts': 'export declare const x: number;\n' }, { './Example': typed('Example'), './Gone': typed('Gone') });
        expect(() => computeApiSurface(packageDir)).toThrow(
            `The declaration entry for './Gone' was not found: ${path.join(packageDir, 'dist', 'Gone.d.ts')}`,
        );
    });
});
