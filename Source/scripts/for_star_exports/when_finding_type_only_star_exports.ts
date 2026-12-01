// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { typeOnlyStarExports } from '../lib/star-exports.mjs';

let packageDir: string;

const write = (file: string, content: string) => {
    const target = path.join(packageDir, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
};

const installExternalPackage = () => {
    write('node_modules/@example/external/package.json', JSON.stringify({ name: '@example/external', types: './index.d.ts' }));
    write('node_modules/@example/external/index.d.ts', 'export interface Shared { id: string; }\nexport declare const shared: Shared;\n');
};

/** Runs the finder on Example.d.ts with the compiler options the API surface uses. */
const starExportsOf = (declarations: string) => {
    write('package.json', JSON.stringify({ name: 'example' }));
    write('Example.d.ts', declarations);
    const entry = path.join(packageDir, 'Example.d.ts');
    const program = ts.createProgram([entry], {
        noEmit: true,
        skipLibCheck: true,
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
    });
    return [...typeOnlyStarExports(program.getTypeChecker(), program.getSourceFile(entry)!).entries()];
};

describe('when finding type-only star exports', () => {
    beforeEach(() => {
        packageDir = mkdtempSync(path.join(os.tmpdir(), 'star-exports-spec-'));
        write('w.d.ts', 'export declare class W { }\nexport interface WProps { id: string; }\n');
        write('v.d.ts', 'export declare const V: number;\n');
    });
    afterEach(() => rmSync(packageDir, { recursive: true, force: true }));

    it('should mark the names of a star export as values', () =>
        starExportsOf("export * from './w';\n").should.deep.equal([['W', false], ['WProps', false]]));

    it('should mark the names of a type-only star export as types', () =>
        starExportsOf("export type * from './w';\n").should.deep.equal([['W', true], ['WProps', true]]));

    it('should list the names of each star export in statement order', () =>
        starExportsOf("export * from './v';\nexport type * from './w';\n").should.deep.equal([['V', false], ['W', true], ['WProps', true]]));

    it('should ignore named, namespace and local exports and unresolved modules', () =>
        starExportsOf(
            "export { W } from './w';\nexport * as Values from './v';\ndeclare const local: number;\nexport { local };\nexport * from './missing';\n",
        ).should.deep.equal([]));

    it('should mark a name a deeper type-only star export reaches as a type', () => {
        write('middle.d.ts', "export type * from './w';\nexport * from './v';\n");
        starExportsOf("export * from './middle';\n").should.deep.equal([['W', true], ['WProps', true], ['V', false]]);
    });

    it('should mark every name below a type-only star export as a type', () => {
        write('middle.d.ts', "export * from './w';\n");
        starExportsOf("export type * from './middle';\n").should.deep.equal([['W', true], ['WProps', true]]);
    });

    it("should let a module's own export shadow its type-only star export", () => {
        write('middle.d.ts', "export { W } from './w';\nexport type * from './w';\n");
        starExportsOf("export * from './middle';\n").should.deep.equal([['W', false], ['WProps', true]]);
    });

    it("should mark a module's own export by the path that reaches the module", () => {
        write('middle.d.ts', "export declare class Own { }\nexport * from './w';\n");
        starExportsOf("export type * from './middle';\n").should.deep.equal([['Own', true], ['W', true], ['WProps', true]]);
    });

    it.each([
        { first: 'export type *', second: 'export *', expected: false },
        { first: 'export *', second: 'export type *', expected: false },
        { first: 'export type *', second: 'export type *', expected: true },
        { first: 'export *', second: 'export *', expected: false },
    ])('should mark a name reached through $first and $second as only a type: $expected', ({ first, second, expected }) => {
        write('a.d.ts', `${first} from './v';\n`);
        write('b.d.ts', `${second} from './v';\n`);
        starExportsOf("export * from './a';\nexport * from './b';\n").should.deep.equal([['V', expected]]);
    });

    it('should mark a name reached only through a type-only star export inside a cycle', () => {
        write('cycle.d.ts', "export * from './Example';\nexport type * from './w';\n");
        starExportsOf("export * from './cycle';\n").should.deep.equal([['W', true], ['WProps', true]]);
    });

    it('should find nothing through a star export of the module itself', () =>
        starExportsOf("export * from './Example';\n").should.deep.equal([]));

    it.each([
        { statement: 'export *', expected: false },
        { statement: 'export type *', expected: true },
    ])('should mark the names of $statement from another package by that statement alone', ({ statement, expected }) => {
        installExternalPackage();
        starExportsOf(`${statement} from '@example/external';\n`).should.deep.equal([['Shared', expected], ['shared', expected]]);
    });

    it.each([
        { statement: 'export *', expected: false },
        { statement: 'export type *', expected: true },
    ])('should mark the names of $statement from an ambient module by that statement alone', ({ statement, expected }) => {
        write('ambient.d.ts', "declare module 'ambient-example' {\n    export const A: number;\n}\n");
        starExportsOf(`/// <reference path="./ambient.d.ts" />\n${statement} from 'ambient-example';\n`).should.deep.equal([['A', expected]]);
    });

    it('should not follow the star exports of another package', () => {
        installExternalPackage();
        write('node_modules/@example/external/index.d.ts', "export type * from './inner';\n");
        write('node_modules/@example/external/inner.d.ts', 'export declare const inner: number;\n');
        starExportsOf("export * from '@example/external';\n").should.deep.equal([['inner', false]]);
    });
});
