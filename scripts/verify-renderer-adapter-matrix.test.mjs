// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    createFixture,
    readJson,
    validateMatrix,
    yarnPackageExtensions,
} from './lib/renderer-adapter-matrix.mjs';

const repositoryDirectory = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
);
const matrixPath = path.join(repositoryDirectory, 'scripts/renderer-adapter-matrix.json');

const loadInputs = () => {
    const matrix = readJson(matrixPath);
    const manifests = {};
    for (const manifestPath of [
        'Source/package.json',
        ...Object.values(matrix.adapters).map(
            (adapter) => `${adapter.directory}/package.json`,
        ),
    ]) {
        const manifest = readJson(path.join(repositoryDirectory, manifestPath));
        manifests[manifest.name] = manifest;
    }
    return { matrix, manifests };
};

const clone = (value) => structuredClone(value);

test('the checked-in renderer adapter matrix is valid', () => {
    const { matrix, manifests } = loadInputs();
    assert.doesNotThrow(() => validateMatrix(matrix, manifests));
});

test('an exact boundary version outside the adapter peer range fails before installation', () => {
    const { matrix, manifests } = loadInputs();
    const invalid = clone(matrix);
    invalid.adapters.mui.boundaries.current['@mui/material'] = '10.0.0';

    assert.throws(
        () => validateMatrix(invalid, manifests),
        /mui\/current pins @mui\/material@10\.0\.0 outside declared peer range/,
    );
});

test('a skewed PrimeReact 11 boundary fails before installation', () => {
    const { matrix, manifests } = loadInputs();
    const invalid = clone(matrix);
    invalid.adapters.primereact11.boundaries.minimum['@primereact/ui'] = '11.1.0';

    assert.throws(
        () => validateMatrix(invalid, manifests),
        /primereact11\/minimum must keep .* aligned/,
    );
});

test('a version probe outside the declared upstream set fails before installation', () => {
    const { matrix, manifests } = loadInputs();
    const invalid = clone(matrix);
    invalid.adapters.primereact11.versionProbeSpecifiers.rxjs = 'rxjs';

    assert.throws(
        () => validateMatrix(invalid, manifests),
        /primereact11 version probe names non-upstream package 'rxjs'/,
    );
});

// Characterization of matrix validation against synthetic inputs.

const syntheticInputs = () => ({
    matrix: {
        schemaVersion: 1,
        sharedPeers: { react: '18.0.0' },
        boundaryPeers: { minimum: {}, current: {} },
        adapters: {
            a: {
                workspace: '@c/adapter',
                boundaries: {
                    minimum: { lib: '1.2.0', other: '3.0.0' },
                    current: { lib: '1.5.0', other: '3.1.0' },
                },
            },
        },
    },
    manifests: {
        '@cratis/components': {
            name: '@cratis/components',
            version: '2.0.0',
            peerDependencies: { react: '^18.0.0', optional: '^1.0.0' },
            peerDependenciesMeta: { optional: { optional: true } },
        },
        '@c/adapter': {
            name: '@c/adapter',
            peerDependencies: {
                '@cratis/components': '^2.0.0',
                lib: '^1.2.0',
                other: '^3.0.0',
            },
            cratis: { upstream: { lib: '^1.2.0', other: '^3.0.0' } },
        },
    },
});

const failures = [
    [
        'unsupported schema',
        (i) => (i.matrix.schemaVersion = 2),
        /Unsupported renderer adapter matrix schema\./,
    ],
    [
        'missing core manifest',
        (i) => delete i.manifests['@cratis/components'],
        /The Core package manifest is required for matrix validation\./,
    ],
    [
        'inexact shared peer',
        (i) => (i.matrix.sharedPeers.react = '^18.0.0'),
        /shared peers pins react to non-exact version '\^18\.0\.0'\./,
    ],
    [
        'inexact boundary peer',
        (i) => (i.matrix.boundaryPeers.current.x = '1'),
        /current boundary peers pins x to non-exact version '1'\./,
    ],
    [
        'missing adapter manifest',
        (i) => delete i.manifests['@c/adapter'],
        /Manifest for @c\/adapter is required\./,
    ],
    [
        'empty version probe',
        (i) => (i.matrix.adapters.a.versionProbeSpecifiers = { lib: '' }),
        /a version probe for lib is empty\./,
    ],
    [
        'non-string version probe',
        (i) => (i.matrix.adapters.a.versionProbeSpecifiers = { lib: 5 }),
        /a version probe for lib is empty\./,
    ],
    [
        'inexact adapter boundary pin',
        (i) => (i.matrix.adapters.a.boundaries.current.lib = '^1.5.0'),
        /a\/current pins lib to non-exact version '\^1\.5\.0'\./,
    ],
    [
        'unknown boundary fixture adapter manifest name',
        (i) => (i.manifests['@c/adapter'].name = '@c/other'),
        /a\/minimum targets @c\/adapter, but its manifest is @c\/other\./,
    ],
    [
        'unpinned adapter peer',
        (i) => delete i.matrix.adapters.a.boundaries.current.other,
        /a\/current does not pin required adapter peer 'other'\./,
    ],
    [
        'pin outside peer range',
        (i) => (i.matrix.adapters.a.boundaries.current.lib = '2.0.0'),
        /a\/current pins lib@2\.0\.0 outside declared peer range '\^1\.2\.0'\./,
    ],
    [
        'upstream claim differs from peer range',
        (i) => (i.manifests['@c/adapter'].cratis.upstream.lib = '^1.0.0'),
        /@c\/adapter upstream claim for lib must exactly match peer range '\^1\.2\.0'\./,
    ],
    [
        'upstream claim without peer',
        (i) => (i.manifests['@c/adapter'].cratis.upstream.extra = '^1.0.0'),
        /@c\/adapter upstream claim 'extra' is not a declared peer\./,
    ],
    [
        'unpinned core peer',
        (i) => delete i.matrix.sharedPeers.react,
        /a\/minimum does not pin required Core peer 'react'\./,
    ],
    [
        'core peer outside range',
        (i) => (i.matrix.sharedPeers.react = '17.0.0'),
        /a\/minimum pins react@17\.0\.0 outside declared peer range '\^18\.0\.0'\./,
    ],
    [
        'minimum boundary not at declared floor',
        (i) => (i.matrix.adapters.a.boundaries.minimum.lib = '1.3.0'),
        /a\/minimum must pin lib to declared floor 1\.2\.0, not 1\.3\.0\./,
    ],
    [
        'aligned packages diverge',
        (i) => {
            i.matrix.adapters.a.alignedPackages = ['lib', 'other'];
        },
        /a\/minimum must keep lib, other aligned\./,
    ],
    [
        'aligned package unpinned',
        (i) => {
            i.matrix.adapters.a.alignedPackages = ['lib', 'missing'];
        },
        /a\/minimum must keep lib, missing aligned\./,
    ],
    [
        'PnP omission names unknown adapter',
        (i) => (i.matrix.confirmedYarnPnpManifestOmissions = [{ adapter: 'zzz' }]),
        /PnP omission names unknown adapter 'zzz'\./,
    ],
];

test('a synthetic matrix is valid', () => {
    const { matrix, manifests } = syntheticInputs();
    assert.doesNotThrow(() => validateMatrix(matrix, manifests));
});

for (const [name, mutate, pattern] of failures) {
    test(`matrix validation rejects ${name}`, () => {
        const inputs = syntheticInputs();
        mutate(inputs);
        assert.throws(() => validateMatrix(inputs.matrix, inputs.manifests), pattern);
    });
}

test('minimum boundary ignores the core package peer', () => {
    const { matrix, manifests } = syntheticInputs();
    manifests['@c/adapter'].peerDependencies['@cratis/components'] = '^1.0.0 || ^2.0.0';
    assert.doesNotThrow(() => validateMatrix(matrix, manifests));
});

test('fixtures merge shared, boundary and adapter peers and reject unknown inputs', () => {
    const { matrix } = syntheticInputs();
    matrix.boundaryPeers.current.react = '18.1.0';
    const fixture = createFixture(matrix, 'a', 'current');
    assert.equal(fixture.adapterKey, 'a');
    assert.equal(fixture.boundary, 'current');
    assert.deepEqual(fixture.peers, { react: '18.1.0', lib: '1.5.0', other: '3.1.0' });
    assert.throws(
        () => createFixture(matrix, 'zzz', 'current'),
        /Unknown renderer adapter 'zzz'\./,
    );
    assert.throws(
        () => createFixture(matrix, 'a', 'next'),
        /Unknown renderer boundary 'next'\./,
    );
    assert.throws(
        () => createFixture({}, 'a', 'current'),
        /Unknown renderer adapter 'a'\./,
    );
});

test('readJson reports unreadable and invalid files with their path', () => {
    const missing = path.join(repositoryDirectory, 'scripts', 'does-not-exist.json');
    assert.throws(
        () => readJson(missing),
        new RegExp(`Could not parse renderer adapter matrix input '${missing}': `, 'u'),
    );
});

test('Yarn package extensions cover only matching adapters with pinned versions', () => {
    const { matrix } = syntheticInputs();
    matrix.confirmedYarnPnpManifestOmissions = [
        { adapter: 'a', package: 'lib', dependency: 'other' },
        { adapter: 'b', package: 'nothing', dependency: 'nothing' },
        { package: 'other', dependency: 'lib' },
    ];
    const fixture = createFixture(matrix, 'a', 'minimum');
    assert.deepEqual(yarnPackageExtensions(matrix, fixture), {
        'lib@1.2.0': { dependencies: { other: '3.0.0' } },
        'other@3.0.0': { dependencies: { lib: '1.2.0' } },
    });
    assert.deepEqual(yarnPackageExtensions({}, fixture), {});

    matrix.confirmedYarnPnpManifestOmissions = [{ package: 'lib', dependency: 'ghost' }];
    assert.throws(
        () => yarnPackageExtensions(matrix, fixture),
        /PnP omission lib -> ghost is not pinned by a\/minimum\./,
    );
});
