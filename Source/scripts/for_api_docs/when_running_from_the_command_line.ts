// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createFixture, fixtureTsconfig, subpath } from './given/a_fixture_package';

const script = path.resolve(import.meta.dirname, '../verify-api-docs.mjs');
const repositoryModules = path.resolve(import.meta.dirname, '../../../node_modules');
const roots: string[] = [];

const selfTestLines = [
    'Running verify-api-docs self-tests...',
    '  ok - flags an undocumented interface and member',
    '  ok - passes a fully documented barrel',
    '  ok - flags undocumented public class and enum members',
    '  ok - passes documented class and enum members',
    '  ok - preserves TSDoc in declaration emit',
    '  ok - ignores an unreachable local export',
    '  ok - follows and dedupes a namespace re-export',
    'Self-tests passed.',
    '',
    '',
].join('\n');

/** A package folder holding a copy of the script, so the script treats the fixture as its own package. */
const packageWith = (files: Record<string, string>) => {
    const root = realpathSync(createFixture(files));
    roots.push(root);
    mkdirSync(path.join(root, 'scripts'), { recursive: true });
    copyFileSync(script, path.join(root, 'scripts/verify-api-docs.mjs'));
    symlinkSync(repositoryModules, path.join(root, 'node_modules'));
    return root;
};

const manifest = (exports: Record<string, unknown>) => JSON.stringify({ name: '@fixture/pkg', exports });

const run = (root: string, ...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(root, 'scripts/verify-api-docs.mjs'), ...args], { encoding: 'utf8' });
    return { status, stdout, stderr };
};

const widgetPackage = (source: string) => packageWith({
    'package.json': manifest({ './Widget': subpath('Widget'), './styles.css': './dist/styles.css' }),
    'tsconfig.json': fixtureTsconfig,
    'Widget/index.ts': source,
});

// Each spec starts the script in a new Node process that compiles the fixture (and, unless skipped,
// runs the self-tests), which takes several seconds on a loaded CI runner.
describe('when running from the command line', { timeout: 30_000 }, () => {
    afterEach(() => {
        for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
    });

    it('should only run the self-tests when asked to', () =>
        run(path.resolve(import.meta.dirname, '../..'), '--self-test-only').should.deep.equal({ status: 0, stdout: selfTestLines, stderr: '' }));

    it('should run the self-tests before passing a fully documented package', () =>
        run(widgetPackage('/** Props. */\nexport interface WidgetProps {\n    /** Label. */\n    label: string;\n}\n')).should.deep.equal({
            status: 0,
            stdout: `${selfTestLines}Checking 1 barrel(s) covering 1 JS export subpath(s) for missing TSDoc...\n\nEvery reachable public declaration and member has a TSDoc comment.\n`,
            stderr: '',
        }));

    it('should list every gap and fail when declarations are undocumented', () =>
        run(widgetPackage('export interface WidgetProps {\n    label: string;\n}\n'), '--skip-self-test').should.deep.equal({
            status: 1,
            stdout: 'Checking 1 barrel(s) covering 1 JS export subpath(s) for missing TSDoc...\n\n',
            stderr: [
                '2 public API doc gap(s) found:',
                '',
                '  Widget/index.ts:1  WidgetProps',
                '    missing TSDoc comment on the exported declaration',
                '    reachable via: ./Widget',
                '  Widget/index.ts:2  WidgetProps.label',
                '    missing TSDoc comment on the member',
                '    reachable via: ./Widget',
                '',
                'Add a TSDoc comment (defaults, units, ownership, callback timing, accessibility, etc. as relevant) to each symbol above.',
                '',
            ].join('\n'),
        }));

    it('should still run when started through a symlinked path', () => {
        const root = widgetPackage('export interface WidgetProps {\n    label: string;\n}\n');
        const link = `${root}-link`;
        symlinkSync(root, link);
        roots.push(link);

        const result = run(link, '--skip-self-test');

        result.status!.should.equal(1);
        result.stderr.should.contain('2 public API doc gap(s) found:');
    });

    it('should fail before checking docs when an exports entry has no source barrel', () =>
        run(packageWith({
            'package.json': manifest({ './Widget': subpath('Widget'), './Other': subpath('Other') }),
            'tsconfig.json': fixtureTsconfig,
        }), '--skip-self-test').should.deep.equal({
            status: 1,
            stdout: '',
            stderr: [
                'Could not resolve every exports map entry to a source file:',
                '  - ./Widget: no source file found for ./dist/esm/Widget/index.d.ts (tried Widget/index.tsx, Widget/index.ts)',
                '  - ./Other: no source file found for ./dist/esm/Other/index.d.ts (tried Other/index.tsx, Other/index.ts)',
                '',
            ].join('\n'),
        }));

    it('should fail when the package manifest cannot be read', () => {
        const root = packageWith({});
        const result = run(root, '--skip-self-test');

        result.status!.should.equal(1);
        result.stderr.should.match(new RegExp(`^Could not read ${path.join(root, 'package.json')}: ENOENT`));
    });

    it('should fail when the package manifest is not JSON', () => {
        const root = packageWith({ 'package.json': '{ not json', 'scripts/package.json': '{}' });
        const result = run(root, '--skip-self-test');

        result.status!.should.equal(1);
        result.stderr.should.match(new RegExp(`^Could not parse ${path.join(root, 'package.json')} as JSON: `));
    });

    it('should refuse to check docs when a self-test fails', () => {
        const result = run(packageWith({
            'package.json': manifest({ './Widget': subpath('Widget') }),
            'tsconfig.json': JSON.stringify({ compilerOptions: { removeComments: true } }),
            'Widget/index.ts': 'export const undocumented = 1;\n',
        }));

        result.status!.should.equal(1);
        result.stdout.should.not.contain('Checking');
        result.stderr.should.equal([
            '  FAIL - preserves TSDoc in declaration emit',
            '    Self-test failed: declaration emit must retain TSDoc comments',
            '',
            'Self-tests failed - refusing to trust the reachability/doc-presence walk. Fix the script before relying on its findings.',
            '',
        ].join('\n'));
    });
});
