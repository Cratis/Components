// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { prepareCore } from './lib/prepare-core.mjs';

const leaf = 'Source/Widget.tsx';
const stamp = 'Source/node_modules/.cache/cratis-components/prepare-stamp.json';
const stylesheet = 'Source/dist/esm/styles.css';
const buildInfo = 'Source/dist/esm/tsconfig.tsbuildinfo';

function fixture(t) {
    const root = mkdtempSync(join(tmpdir(), 'components-prepare-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const put = (file, content = file) => {
        mkdirSync(join(root, dirname(file)), { recursive: true });
        writeFileSync(join(root, file), content);
    };
    const remove = (file) => rmSync(join(root, file));
    for (const file of [
        'package.json', 'yarn.lock', '.yarnrc.yml', '.yarn/releases/yarn.cjs', 'tsconfig.json', 'rollup.config.mjs',
        'scripts/prepare-core.mjs', 'scripts/run-typescript.mjs', 'scripts/lib/compiler.mjs',
        'Source/package.json', leaf,
    ]) put(file);

    const invoke = (options = {}) => {
        const calls = [];
        prepareCore({
            root,
            run(script) {
                calls.push(script);
                if (script === 'generate-parts' || script === 'prepare') {
                    put('Source/types/parts.ts', options.generatedParts ?? 'generated parts');
                }
                if (script === 'prepare') {
                    for (const file of [
                        'Source/dist/esm/index.js', 'Source/dist/esm/index.d.ts', 'Source/dist/esm/package.json',
                        stylesheet, buildInfo, 'Source/dist/esm/Widget.js',
                    ]) put(file);
                }
            },
            ...options,
        });
        return calls;
    };
    return { root, put, remove, invoke };
}

test('prepares without a stamp, then skips unchanged inputs and outputs', (t) => {
    const { invoke, put } = fixture(t);
    assert.deepEqual(invoke(), ['generate-parts', 'prepare']);
    put('Source/nested/node_modules/dependency/index.js');
    assert.deepEqual(invoke(), ['generate-parts']);
});

for (const [name, change] of [
    ['a source edit', ({ put }) => put(leaf, 'changed')],
    ['a source deletion', ({ remove }) => remove(leaf)],
    ['a source rename', ({ root }) => renameSync(join(root, leaf), join(root, 'Source/Renamed.tsx'))],
    ['a new source file', ({ put }) => put('Source/Widget.stories.tsx')],
    ['a shared config change', ({ put }) => put('tsconfig.json', 'changed')],
    ['a missing output', ({ remove }) => remove('Source/dist/esm/Widget.js')],
    ['a changed output timestamp', ({ root }) => utimesSync(join(root, stylesheet), 0, 0)],
    ['a missing tsbuildinfo', ({ remove }) => remove(buildInfo)],
    ['a missing stamp', ({ remove }) => remove(stamp)],
    ['a corrupt stamp', ({ put }) => put(stamp, '{')],
]) {
    test(`prepares after ${name}, then can skip again`, (t) => {
        const repo = fixture(t);
        assert.deepEqual(repo.invoke(), ['generate-parts', 'prepare']);
        change(repo);
        assert.deepEqual(repo.invoke(), ['generate-parts', 'prepare']);
        assert.deepEqual(repo.invoke(), ['generate-parts']);
    });
}

test('uses newly generated parts to decide whether to prepare', (t) => {
    const { invoke } = fixture(t);
    assert.deepEqual(invoke(), ['generate-parts', 'prepare']);
    const options = { generatedParts: 'new parts' };
    assert.deepEqual(invoke(options), ['generate-parts', 'prepare']);
    assert.deepEqual(invoke(options), ['generate-parts']);
});

for (const [name, options, expected] of [
    ['CI=true', { ci: 'true' }, ['prepare']],
    ['CI=1', { ci: '1' }, ['prepare']],
    ['CI=false', { ci: 'false' }, ['generate-parts']],
    ['CI empty', { ci: '' }, ['generate-parts']],
    ['--force', { force: true }, ['generate-parts', 'prepare']],
]) {
    test(`handles ${name} with an otherwise valid stamp`, (t) => {
        const { invoke } = fixture(t);
        assert.deepEqual(invoke(), ['generate-parts', 'prepare']);
        assert.deepEqual(invoke(options), expected);
    });
}
