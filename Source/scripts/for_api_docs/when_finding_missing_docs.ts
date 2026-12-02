// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { rmSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { buildProgram, findMissingDocs, resolveBarrelsFromExports, walkReachableExports } from '../verify-api-docs.mjs';
import { createFixture, fixtureTsconfig, subpath } from './given/a_fixture_package';

const roots: string[] = [];

const fixture = (files: Record<string, string>) => {
    const root = createFixture({ 'tsconfig.json': fixtureTsconfig, ...files });
    roots.push(root);
    return root;
};

/** Runs the check over a fixture package whose `./Widget` subpath (or the given exports) reaches the files. */
const missingDocsOf = (files: Record<string, string>, exports: Record<string, unknown> = { './Widget': subpath('Widget') }) => {
    const root = fixture(files);
    const { fileToSubpaths } = resolveBarrelsFromExports({ name: '@fixture/pkg', exports }, root);
    return findMissingDocs(root, fileToSubpaths);
};

const symbolsMissingDocsIn = (files: Record<string, string>) => missingDocsOf(files).map((violation) => violation.symbol);

const declarationGap = (symbol: string, file: string, line: number, subpaths = ['./Widget']) =>
    ({ subpaths, symbol, file, line, reason: 'missing TSDoc comment on the exported declaration' });

const memberGap = (symbol: string, file: string, line: number, subpaths = ['./Widget']) =>
    ({ subpaths, symbol, file, line, reason: 'missing TSDoc comment on the member' });

describe('when finding missing docs', () => {
    afterEach(() => {
        for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
    });

    it('should report an undocumented interface and its undocumented members with their locations', () =>
        missingDocsOf({
            'Widget/index.ts': 'export interface WidgetProps {\n    label: string;\n    /** Documented. */\n    size: number;\n}\n',
        }).should.deep.equal([
            declarationGap('WidgetProps', 'Widget/index.ts', 1),
            memberGap('WidgetProps.label', 'Widget/index.ts', 2),
        ]));

    it('should accept summaries and tags with text but not tags without text', () =>
        symbolsMissingDocsIn({
            'Widget/index.ts': [
                '/** Props. @typeParam T The item. */',
                'export interface ListProps<T> {',
                '    /** Items. */',
                '    items: T[];',
                '    /** @deprecated Use items instead. */',
                '    legacy?: T[];',
                '    /** @internal */',
                '    tagged?: T[];',
                '}',
                '/** @internal */',
                'export const hidden = 1;',
                '',
            ].join('\n'),
        }).should.deep.equal(['ListProps.tagged', 'hidden']));

    it('should check type aliases and their object literal members, functions and constants but skip default exports', () =>
        symbolsMissingDocsIn({
            'Widget/index.ts': [
                'export type Options = { size: number };',
                'export type Size = \'small\' | \'large\';',
                'export function run() {}',
                'export const value = 1;',
                '/** Documented. */',
                'export function documented() {}',
                'export default function () {}',
                '',
            ].join('\n'),
        }).should.deep.equal(['Options', 'Options.size', 'Size', 'run', 'value']));

    it('should check public class members and parameter properties but not private, protected or constructors', () =>
        symbolsMissingDocsIn({
            'Widget/index.ts': [
                '/** A worker. */',
                'export class Worker {',
                '    missing = 1;',
                '    /** Documented. */',
                '    documented = 2;',
                '    #secret = 3;',
                '    private hidden = 4;',
                '    protected inherited = 5;',
                '    constructor(public open: string, readonly fixed: string, private hiddenId: string, protected guarded: string, plain: string) {}',
                '    static missingStatic() {}',
                '    get computed() { return 1; }',
                '    set computed(value: number) {}',
                '    overloaded(): void;',
                '    overloaded(value: string): void;',
                '    overloaded(value?: string) {}',
                '}',
                '/** Modes. */',
                'export enum Mode {',
                '    Missing = \'missing\',',
                '    /** Documented. */',
                '    Documented = \'documented\',',
                '}',
                '/** Constants. */',
                'export const enum Flag {',
                '    On,',
                '}',
                '',
            ].join('\n'),
        }).should.deep.equal([
            'Worker.missing',
            'Worker.open',
            'Worker.fixed',
            'Worker.missingStatic',
            'Worker.computed',
            'Worker.overloaded',
            'Mode.Missing',
            'Flag.On',
        ]));

    it('should only check what a consumer can import from a subpath', () =>
        missingDocsOf({
            'Widget/index.ts': [
                'import { Base } from \'./base\';',
                '/** Props. */',
                'export interface WidgetProps extends Base {',
                '    /** Own. */',
                '    own: string;',
                '}',
                'export const { first } = { first: 1 };',
                '',
            ].join('\n'),
            'Widget/base.ts': 'export interface Base {\n    inherited: string;\n}\n',
            'Widget/internal.ts': 'export const helperNeverReExported = 1;\n',
        }).should.deep.equal([]));

    it('should follow star and namespace re-exports, reporting each gap once with every subpath reaching it', () =>
        missingDocsOf(
            {
                'index.ts': 'import * as Widget from \'./Widget\';\nexport { Widget };\nexport * as Parts from \'./parts\';\n',
                'Widget/index.ts': 'export * from \'./props\';\n',
                'Widget/props.ts': 'export interface WidgetProps {\n    label: string;\n}\n',
                'parts.ts': '\n\nexport const part = 1;\n',
            },
            { './Widget': subpath('Widget'), '.': { types: './dist/esm/index.d.ts' } },
        ).should.deep.equal([
            declarationGap('Parts.part', 'parts.ts', 3, ['.']),
            declarationGap('WidgetProps', 'Widget/props.ts', 1, ['.', './Widget']),
            memberGap('WidgetProps.label', 'Widget/props.ts', 2, ['.', './Widget']),
        ]));

    it('should order gaps by file and then line', () =>
        missingDocsOf({
            'Widget/index.ts': 'export * from \'./b\';\nexport * from \'./a\';\n',
            'Widget/a.ts': 'export const second = 2;\n\nexport const third = 3;\n',
            'Widget/b.ts': '\n\nexport const fourth = 4;\nexport const first = 1;\n',
        }).map(({ file, line, symbol }) => `${file}:${line} ${symbol}`).should.deep.equal([
            'Widget/a.ts:1 second',
            'Widget/a.ts:3 third',
            'Widget/b.ts:3 fourth',
            'Widget/b.ts:4 first',
        ]));

    it('should expand a module once when two namespaces re-export it', () =>
        missingDocsOf({
            'Widget/index.ts': 'export * as First from \'./parts\';\nexport * as Second from \'./parts\';\n',
            'Widget/parts.ts': 'export const part = 1;\n',
        }).map(({ symbol }) => symbol).should.deep.equal(['First.part']));

    it('should check members behind namespaces that re-export each other in a cycle, once', () =>
        symbolsMissingDocsIn({
            'Widget/index.ts': 'import * as B from \'./b\';\nexport { B };\nexport const a = 1;\n',
            'Widget/b.ts': 'import * as A from \'./index\';\nexport { A };\nexport const b = 1;\n',
        }).should.deep.equal(['B.b', 'a']));

    it('should visit each reachable declaration once, with the name path and export reaching it', () => {
        const root = fixture({
            'Widget/index.ts': 'export { Props as Alias } from \'./props\';\nexport { Props } from \'./props\';\nexport * as Nested from \'./props\';\n',
            'Widget/props.ts': 'export interface Props {\n    label: string;\n}\n',
        });
        const barrel = path.join(root, 'Widget/index.ts');
        const program = buildProgram(root, [barrel]);
        const visits: string[] = [];

        walkReachableExports(program.getTypeChecker(), program, barrel, (target: { name: string }, namePath: string, exported: { name: string }) =>
            visits.push(`${namePath} ${target.name} ${exported.name}`));

        visits.should.deep.equal(['Alias Props Alias']);
    });

    it('should refuse to walk a barrel the program does not contain', () => {
        const root = fixture({ 'Widget/index.ts': 'export const a = 1;\n' });
        const program = buildProgram(root, [path.join(root, 'Widget/index.ts')]);
        const missing = path.join(root, 'Other/index.ts');

        (() => walkReachableExports(program.getTypeChecker(), program, missing, () => undefined))
            .should.throw(`Barrel not found in program: ${missing}`);
    });

    it('should refuse to build a program without a readable tsconfig', () => {
        const root = createFixture({ 'Widget/index.ts': 'export const a = 1;\n' });
        roots.push(root);

        (() => buildProgram(root, [path.join(root, 'Widget/index.ts')]))
            .should.throw(`Cannot read file '${path.join(root, 'tsconfig.json')}'.`);
    });
});
