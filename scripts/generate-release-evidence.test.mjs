// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import {
    buildPublishableShape,
    prepareOutputDirectory,
    requireCleanWorkingTree,
    resolveEvidenceCommit,
    validateCleanWorkingTreeStatus,
} from './generate-release-evidence.mjs';
import {
    archiveBindingProperties,
    assertFileHashes,
    bindSbomToArchive,
    computeFileHashes,
    packageArtifactStem,
    readPackedPackageJson,
    selectReleasePackages,
    validateCommit,
    validatePackedIdentity,
    validateReleaseEvidenceIndex,
    validateSafeFilename,
    validateSbom,
} from './lib/release-evidence.mjs';

const createTarHeader = (entryName, contents) => {
    const header = Buffer.alloc(512);
    header.write(entryName, 0, 100, 'utf8');
    header.write('0000644\0', 100, 8, 'ascii');
    header.write('0000000\0', 108, 8, 'ascii');
    header.write('0000000\0', 116, 8, 'ascii');
    header.write(`${contents.length.toString(8).padStart(11, '0')}\0`, 124, 12, 'ascii');
    header.write('00000000000\0', 136, 12, 'ascii');
    header.fill(0x20, 148, 156);
    header[156] = '0'.charCodeAt(0);
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');
    const checksum = [...header].reduce((total, byte) => total + byte, 0);
    header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');
    return header;
};

const createTarEntry = (entryName, value) => {
    const contents = Buffer.from(
        typeof value === 'string' ? value : JSON.stringify(value),
    );
    const blocks = [createTarHeader(entryName, contents), contents];
    const padding = (512 - (contents.length % 512)) % 512;
    if (padding > 0) blocks.push(Buffer.alloc(padding));
    return blocks;
};

const createArchive = (filePath, entries) => {
    const blocks = entries.flatMap(([entryName, value]) =>
        createTarEntry(entryName, value),
    );
    blocks.push(Buffer.alloc(1024));
    writeFileSync(filePath, gzipSync(Buffer.concat(blocks), { mtime: 0 }));
};

const withTemporaryDirectory = (action) => {
    const directory = mkdtempSync(path.join(tmpdir(), 'cratis-release-evidence-test-'));
    try {
        action(directory);
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
};

const compatibilityEntry = {
    name: '@cratis/example',
    version: '1.2.3',
    role: 'tooling',
    private: false,
    packageAccess: 'public',
};

const createBoundSbom = () => ({
    bomFormat: 'CycloneDX',
    specVersion: '1.6',
    metadata: {
        component: {
            type: 'library',
            name: '@cratis/example',
            version: '1.2.3',
            'bom-ref': '@cratis/example@1.2.3',
            hashes: [{ alg: 'SHA-512', content: 'a'.repeat(128) }],
            properties: [
                {
                    name: archiveBindingProperties.archiveFilename,
                    value: 'cratis-example-1.2.3.tgz',
                },
                { name: archiveBindingProperties.archiveSha512, value: 'a'.repeat(128) },
                { name: archiveBindingProperties.commit, value: 'b'.repeat(40) },
            ],
        },
    },
    components: [],
    dependencies: [{ ref: '@cratis/example@1.2.3', dependsOn: [] }],
});

test('evidence commit must match the checked-out HEAD', () => {
    assert.throws(
        () => resolveEvidenceCommit('0'.repeat(40)),
        /does not match checked-out HEAD/,
    );
});

test('release evidence rejects tracked working-tree drift', () => {
    assert.doesNotThrow(() => validateCleanWorkingTreeStatus(''));
    assert.throws(
        () => validateCleanWorkingTreeStatus(' M package.json'),
        /requires a clean working tree/,
    );
});

test('release evidence rejects untracked build inputs before binding to a commit', () => {
    withTemporaryDirectory((directory) => {
        const initialization = spawnSync('git', ['init', '--quiet'], { cwd: directory });
        assert.equal(initialization.status, 0);
        mkdirSync(path.join(directory, 'Source'));
        writeFileSync(
            path.join(directory, 'Source', 'untracked.ts'),
            'export const value = 42;\n',
        );

        assert.throws(
            () => requireCleanWorkingTree(directory, { includeUntracked: true }),
            /requires a clean working tree/,
        );
    });
});

test('publishable builds clean generated output before compiling', () => {
    const commands = [];
    buildPublishableShape(
        [{ name: '@cratis/example-adapter', role: 'renderer-adapter' }],
        (command, arguments_) => commands.push([command, arguments_]),
    );

    assert.deepEqual(commands, [
        ['yarn', ['workspace', '@cratis/example-adapter', 'run', 'clean']],
        ['yarn', ['workspace', '@cratis/example-adapter', 'run', 'build']],
    ]);
});

test('release evidence rejects a symlink as its output directory', () => {
    withTemporaryDirectory((directory) => {
        const target = path.join(directory, 'target');
        const output = path.join(directory, 'output');
        mkdirSync(target);
        symlinkSync(target, output, 'dir');

        assert.throws(
            () => prepareOutputDirectory(output),
            /must not be a symbolic link/,
        );
    });
});

test('archive hash mismatch fails', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'example.tgz');
        writeFileSync(archivePath, 'archive bytes');
        assert.throws(
            () =>
                assertFileHashes(archivePath, {
                    sha256: '0'.repeat(64),
                    sha512: '0'.repeat(128),
                }),
            /hash mismatch/,
        );
    });
});

test('wrong packed package identity fails', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'example.tgz');
        createArchive(archivePath, [
            [
                'package/package.json',
                {
                    name: '@cratis/wrong',
                    version: '1.2.3',
                    publishConfig: { access: 'public' },
                },
            ],
        ]);
        const packedPackage = readPackedPackageJson(archivePath);
        assert.throws(
            () => validatePackedIdentity(packedPackage, compatibilityEntry),
            /identity\/access/,
        );
    });
});

test('missing SBOM archive binding fails', () => {
    const sbom = createBoundSbom();
    sbom.metadata.component.properties = sbom.metadata.component.properties.filter(
        ({ name }) => name !== archiveBindingProperties.archiveFilename,
    );
    assert.throws(
        () =>
            validateSbom(sbom, {
                name: compatibilityEntry.name,
                version: compatibilityEntry.version,
                sha512: 'a'.repeat(128),
                tarball: 'cratis-example-1.2.3.tgz',
                commit: 'b'.repeat(40),
            }),
        /missing archive binding/,
    );
});

test('path and filename traversal is rejected', () => {
    assert.throws(() => validateSafeFilename('../example.tgz'), /Unsafe/);
    assert.throws(() => validateSafeFilename('folder\\example.tgz'), /Unsafe/);
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'unsafe.tgz');
        createArchive(archivePath, [
            ['../package.json', '{}'],
            ['package/package.json', { name: '@cratis/example', version: '1.2.3' }],
        ]);
        assert.throws(() => readPackedPackageJson(archivePath), /Unsafe archive path/);
    });
});

test('archive parsing rejects decompressed data above its bounded evidence limit', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'oversized.tgz');
        writeFileSync(
            archivePath,
            gzipSync(Buffer.alloc(32 * 1024 * 1024 + 1), { mtime: 0 }),
        );

        assert.throws(
            () => readPackedPackageJson(archivePath),
            /decompressed size limit/,
        );
    });
});

test('archive parsing rejects hidden entries after the tar end marker', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'trailing-entry.tgz');
        const blocks = [
            ...createTarEntry('package/package.json', {
                name: '@cratis/example',
                version: '1.2.3',
            }),
            Buffer.alloc(512),
            ...createTarEntry('package/hidden.js', 'hidden'),
            Buffer.alloc(1024),
        ];
        writeFileSync(archivePath, gzipSync(Buffer.concat(blocks), { mtime: 0 }));

        assert.throws(
            () => readPackedPackageJson(archivePath),
            /non-zero data after its end marker/,
        );
    });
});

test('SBOM dependencies reject duplicate dependsOn references', () => {
    const sbom = createBoundSbom();
    sbom.components.push({
        type: 'library',
        name: 'dependency',
        version: '1.0.0',
        'bom-ref': 'dependency@1.0.0',
    });
    sbom.dependencies[0].dependsOn = ['dependency@1.0.0', 'dependency@1.0.0'];

    assert.throws(
        () =>
            validateSbom(sbom, {
                name: compatibilityEntry.name,
                version: compatibilityEntry.version,
                sha512: 'a'.repeat(128),
                tarball: 'cratis-example-1.2.3.tgz',
                commit: 'b'.repeat(40),
            }),
        /duplicate dependsOn reference/,
    );
});

test('release package order comes only from gaScope', () => {
    const manifest = {
        gaScope: { publicPackages: ['@cratis/second', '@cratis/first'] },
        packages: [
            { name: '@cratis/first', version: '1.0.0' },
            { name: '@cratis/second', version: '2.0.0' },
        ],
    };
    assert.deepEqual(
        selectReleasePackages(manifest).map(({ name }) => name),
        ['@cratis/second', '@cratis/first'],
    );
});

// Characterization of release-evidence validation branches.

const sbomExpectation = {
    name: '@cratis/example',
    version: '1.2.3',
    sha512: 'a'.repeat(128),
    tarball: 'cratis-example-1.2.3.tgz',
    commit: 'b'.repeat(40),
};

const tarBlocks = (entryName, value, { type = '0', linkName = '', prefix = '' } = {}) => {
    const contents = Buffer.from(
        typeof value === 'string' ? value : JSON.stringify(value),
    );
    const header = createTarHeader(entryName, contents);
    header[156] = type.charCodeAt(0);
    if (linkName) header.write(linkName, 157, 100, 'utf8');
    if (prefix) header.write(prefix, 345, 155, 'utf8');
    header.fill(0x20, 148, 156);
    const checksum = [...header].reduce((total, byte) => total + byte, 0);
    header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');
    const padding = (512 - (contents.length % 512)) % 512;
    return [header, contents, Buffer.alloc(padding)];
};

const writeTarball = (filePath, blocks, { end = true } = {}) => {
    const all = end ? [...blocks, Buffer.alloc(1024)] : blocks;
    writeFileSync(filePath, gzipSync(Buffer.concat(all), { mtime: 0 }));
};

const manifestJson = { name: '@cratis/example', version: '1.2.3' };

test('validateCommit normalizes valid commits and rejects everything else', () => {
    assert.equal(validateCommit('A'.repeat(40)), 'a'.repeat(40));
    for (const bad of ['abc', 'g'.repeat(40), undefined, 42, 'a'.repeat(41)]) {
        assert.throws(() => validateCommit(bad), /exactly 40 hexadecimal/);
    }
});

test('validateSafeFilename accepts plain names and names the description on failure', () => {
    assert.equal(validateSafeFilename('a-b_c.1.tgz'), 'a-b_c.1.tgz');
    for (const bad of ['', '.', '..', '-a', 'a/b', 'a\\b', 'a b', undefined, 5]) {
        assert.throws(
            () => validateSafeFilename(bad, 'thing'),
            new RegExp(
                `^Error: Unsafe thing '${String(bad).replace(/[\\.]/gu, '\\$&')}'\\.$`,
                'u',
            ),
        );
    }
    assert.throws(() => validateSafeFilename('../x'), /Unsafe filename '\.\.\/x'/);
});

test('packageArtifactStem builds a stem and rejects unsafe names and versions', () => {
    assert.equal(packageArtifactStem('@cratis/example', '1.2.3'), 'cratis-example-1.2.3');
    assert.equal(
        packageArtifactStem('@cratis/example', '1.2.3-rc.1'),
        'cratis-example-1.2.3-rc.1',
    );
    for (const bad of ['example', '@cratis', '@cratis/a/b', undefined, '@cratis/a b']) {
        assert.throws(() => packageArtifactStem(bad, '1.2.3'), /Unsafe package name/);
    }
    for (const bad of ['1.2', 'v1.2.3', undefined, '1.2.3+build']) {
        assert.throws(
            () => packageArtifactStem('@cratis/a', bad),
            /Unsafe package version/,
        );
    }
});

test('selectReleasePackages rejects malformed compatibility metadata', () => {
    const entry = (name) => ({ name, version: '1.0.0' });
    const cases = [
        [{}, /must define gaScope\.publicPackages/],
        [
            { gaScope: { publicPackages: [] }, packages: [] },
            /must define gaScope\.publicPackages/,
        ],
        [{ gaScope: { publicPackages: ['@c/a'] } }, /must define package entries/],
        [
            {
                gaScope: { publicPackages: ['@c/a'] },
                packages: [entry('@c/a'), entry('@c/a')],
            },
            /invalid or duplicate package entry '@c\/a'/,
        ],
        [
            { gaScope: { publicPackages: ['@c/a'] }, packages: [null] },
            /invalid or duplicate package entry '<missing>'/,
        ],
        [
            { gaScope: { publicPackages: ['@c/a', '@c/a'] }, packages: [entry('@c/a')] },
            /invalid or duplicate package '@c\/a'/,
        ],
        [
            { gaScope: { publicPackages: [5] }, packages: [entry('@c/a')] },
            /invalid or duplicate package '5'/,
        ],
        [
            { gaScope: { publicPackages: ['@c/b'] }, packages: [entry('@c/a')] },
            /gaScope package '@c\/b' has no compatibility entry/,
        ],
    ];
    for (const [manifest, pattern] of cases) {
        assert.throws(() => selectReleasePackages(manifest), pattern);
    }
});

test('computeFileHashes and assertFileHashes agree for matching content', () => {
    withTemporaryDirectory((directory) => {
        const filePath = path.join(directory, 'a.tgz');
        writeFileSync(filePath, 'bytes');
        const hashes = computeFileHashes(filePath);
        assert.match(hashes.sha256, /^[0-9a-f]{64}$/u);
        assert.match(hashes.sha512, /^[0-9a-f]{128}$/u);
        assert.doesNotThrow(() => assertFileHashes(filePath, hashes));
        assert.throws(
            () => assertFileHashes(filePath, { ...hashes, sha256: '0'.repeat(64) }),
            /Archive hash mismatch for 'a\.tgz'\./,
        );
    });
});

test('readPackedPackageJson reads manifests through prefix, long-name and PAX headers', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'a.tgz');
        writeTarball(archivePath, [
            ...tarBlocks('package.json', manifestJson, { prefix: 'package' }),
        ]);
        assert.deepEqual(readPackedPackageJson(archivePath), manifestJson);

        writeTarball(archivePath, [
            ...tarBlocks('ignored', 'package/package.json\0', { type: 'L' }),
            ...tarBlocks('x', manifestJson),
        ]);
        assert.deepEqual(readPackedPackageJson(archivePath), manifestJson);

        const record = ' path=package/package.json\n';
        const pax = `${String(record.length + String(record.length + 2).length).padStart(2, '0')}${record}`;
        writeTarball(archivePath, [
            ...tarBlocks('PaxHeader', `${pax.length}${record}`, { type: 'x' }),
            ...tarBlocks('x', manifestJson),
            ...tarBlocks('g', '', { type: 'g' }),
        ]);
        assert.deepEqual(readPackedPackageJson(archivePath), manifestJson);
    });
});

test('readPackedPackageJson rejects malformed PAX records', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'a.tgz');
        const cases = [
            ['nospace', /Invalid PAX record\./],
            ['0 a=b\n', /Invalid PAX record length/],
            ['99 a=b\n', /Invalid PAX record bounds/],
            ['6 ab\n\n', /Invalid PAX record bounds|Invalid PAX record value/],
            ['5 =b\n', /Invalid PAX record value/],
        ];
        for (const [payload, pattern] of cases) {
            writeTarball(archivePath, [
                ...tarBlocks('PaxHeader', payload, { type: 'x' }),
                ...tarBlocks('package/package.json', manifestJson),
            ]);
            assert.throws(() => readPackedPackageJson(archivePath), pattern);
        }
    });
});

test('readPackedPackageJson rejects structurally invalid archives', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'a.tgz');
        const manifestEntry = () => tarBlocks('package/package.json', manifestJson);
        const cases = [
            ['no end marker', [...manifestEntry()], { end: false }, /no end marker/],
            [
                'missing manifest',
                [...tarBlocks('package/index.js', 'x')],
                {},
                /missing package\/package\.json/,
            ],
            [
                'duplicate manifest',
                [...manifestEntry(), ...manifestEntry()],
                {},
                /duplicate package\/package\.json/,
            ],
            [
                'non-regular manifest',
                [...tarBlocks('package/package.json', manifestJson, { type: '5' })],
                {},
                /must be a regular archive entry/,
            ],
            [
                'invalid JSON',
                [...tarBlocks('package/package.json', '{nope')],
                {},
                /Packed package\.json is invalid JSON: /,
            ],
            [
                'unsafe link target',
                [
                    ...tarBlocks('package/link', '', { type: '2', linkName: '../etc' }),
                    ...manifestEntry(),
                ],
                {},
                /Unsafe archive path '\.\.\/etc'/,
            ],
        ];
        for (const [, blocks, options, pattern] of cases) {
            writeTarball(archivePath, blocks, options);
            assert.throws(() => readPackedPackageJson(archivePath), pattern);
        }
    });
});

test('readPackedPackageJson rejects corrupt headers and entries beyond the archive', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'a.tgz');
        const corrupt = tarBlocks('package/package.json', manifestJson);
        corrupt[0][0] ^= 0x01;
        writeTarball(archivePath, corrupt);
        assert.throws(
            () => readPackedPackageJson(archivePath),
            /Invalid tar header checksum/,
        );

        const truncated = tarBlocks('package/package.json', manifestJson);
        writeTarball(archivePath, [truncated[0]], { end: false });
        assert.throws(
            () => readPackedPackageJson(archivePath),
            /Tar entry exceeds archive bounds/,
        );

        const badSize = tarBlocks('package/package.json', manifestJson);
        badSize[0].write('zzzzzzzzzzz\0', 124, 12, 'ascii');
        badSize[0].fill(0x20, 148, 156);
        const total = [...badSize[0]].reduce((sum, byte) => sum + byte, 0);
        badSize[0].write(`${total.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');
        writeTarball(archivePath, badSize);
        assert.throws(() => readPackedPackageJson(archivePath), /Invalid tar entry size/);

        const binarySize = tarBlocks('package/package.json', manifestJson);
        binarySize[0][124] = 0x80;
        binarySize[0].fill(0x20, 148, 156);
        const sum = [...binarySize[0]].reduce((value, byte) => value + byte, 0);
        binarySize[0].write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');
        writeTarball(archivePath, binarySize);
        assert.throws(
            () => readPackedPackageJson(archivePath),
            /Unsupported binary tar entry size/,
        );
    });
});

test('readPackedPackageJson rejects non-gzip input and an oversized compressed archive', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'a.tgz');
        writeFileSync(archivePath, 'not gzip');
        assert.throws(
            () => readPackedPackageJson(archivePath),
            /incorrect header check|Z_DATA_ERROR|unknown compression/iu,
        );
        writeFileSync(archivePath, Buffer.alloc(32 * 1024 * 1024 + 1));
        assert.throws(() => readPackedPackageJson(archivePath), /compressed size limit/);
    });
});

test('readPackedPackageJson rejects unsafe archive paths of every kind', () => {
    withTemporaryDirectory((directory) => {
        const archivePath = path.join(directory, 'a.tgz');
        for (const bad of ['/abs/file', 'package//x', 'package/./x', 'C:/x', 'a\\b']) {
            writeTarball(archivePath, tarBlocks(bad, 'x'));
            assert.throws(
                () => readPackedPackageJson(archivePath),
                /Unsafe archive path/,
            );
        }
    });
});

test('validatePackedIdentity accepts a matching public package and rejects each mismatch', () => {
    const packed = {
        name: '@cratis/example',
        version: '1.2.3',
        publishConfig: { access: 'public' },
    };
    assert.doesNotThrow(() => validatePackedIdentity(packed, compatibilityEntry));
    const mismatches = [
        [{ ...packed, name: 'x' }, compatibilityEntry],
        [{ ...packed, version: '9.9.9' }, compatibilityEntry],
        [{ ...packed, private: true }, compatibilityEntry],
        [{ ...packed, publishConfig: { access: 'restricted' } }, compatibilityEntry],
        [packed, { ...compatibilityEntry, packageAccess: 'restricted' }],
        [packed, { ...compatibilityEntry, private: true }],
        [undefined, compatibilityEntry],
    ];
    for (const [candidate, entry] of mismatches) {
        assert.throws(
            () => validatePackedIdentity(candidate, entry),
            /Packed package identity\/access does not match compatibility metadata for '@cratis\/example'\./,
        );
    }
});

test('validateSbom accepts a bound SBOM and rejects structural defects', () => {
    assert.doesNotThrow(() => validateSbom(createBoundSbom(), sbomExpectation));
    const mutate = (change) => {
        const sbom = createBoundSbom();
        change(sbom);
        return sbom;
    };
    const cases = [
        [{ bomFormat: 'x' }, /CycloneDX JSON specification version 1\.6/],
        [
            mutate((s) => (s.specVersion = '1.5')),
            /CycloneDX JSON specification version 1\.6/,
        ],
        [mutate((s) => (s.metadata.component.type = 'application')), /must be a library/],
        [mutate((s) => delete s.metadata), /must be a library/],
        [
            mutate((s) => (s.metadata.component.version = '9')),
            /root component is not '@cratis\/example@1\.2\.3'/,
        ],
        [mutate((s) => (s.dependencies = {})), /dependencies must be an array/],
        [mutate((s) => (s.components = {})), /components must be an array when present/],
        [
            mutate((s) => s.components.push({ 'bom-ref': '@cratis/example@1.2.3' })),
            /unique non-empty bom-ref/,
        ],
        [mutate((s) => s.components.push({})), /unique non-empty bom-ref/],
        [
            mutate((s) => s.dependencies.push({ ref: 'nope' })),
            /invalid dependency ref 'nope'/,
        ],
        [mutate((s) => s.dependencies.push({})), /invalid dependency ref '<missing>'/],
        [
            mutate((s) => s.dependencies.push({ ref: '@cratis/example@1.2.3' })),
            /invalid dependency ref/,
        ],
        [
            mutate((s) => (s.dependencies[0].dependsOn = ['nope'])),
            /invalid dependsOn reference/,
        ],
        [
            mutate((s) => (s.dependencies[0].dependsOn = 'x')),
            /invalid dependsOn reference/,
        ],
        [
            mutate((s) => {
                s.components.push({ 'bom-ref': 'd' });
                s.dependencies = [{ ref: 'd' }];
            }),
            /do not include the metadata component/,
        ],
    ];
    for (const [sbom, pattern] of cases) {
        assert.throws(() => validateSbom(sbom, sbomExpectation), pattern);
    }
});

test('validateSbom resolves grouped component names', () => {
    const sbom = createBoundSbom();
    sbom.metadata.component.group = '@cratis';
    sbom.metadata.component.name = 'example';
    assert.doesNotThrow(() => validateSbom(sbom, sbomExpectation));
    sbom.metadata.component.group = '';
    assert.throws(() => validateSbom(sbom, sbomExpectation), /root component is not/);
});

test('validateSbom rejects invalid archive binding details', () => {
    const mutate = (change, expected = sbomExpectation) => {
        const sbom = createBoundSbom();
        change(sbom.metadata.component, sbom);
        return [sbom, expected];
    };
    const cases = [
        [
            ...mutate(() => {}, { ...sbomExpectation, tarball: '../x' }),
            /Unsafe SBOM archive filename/,
        ],
        [
            ...mutate(() => {}, { ...sbomExpectation, commit: 'zz' }),
            /exactly 40 hexadecimal/,
        ],
        [
            ...mutate(() => {}, { ...sbomExpectation, sha512: 'A'.repeat(128) }),
            /lowercase hexadecimal/,
        ],
        [...mutate((c) => (c.hashes = [])), /missing hashes/],
        [...mutate((c) => (c.hashes = {})), /missing hashes/],
        [
            ...mutate((c) => c.hashes.push({ alg: 'SHA-512', content: 'a' })),
            /invalid or duplicate hash/,
        ],
        [
            ...mutate((c) => c.hashes.push({ alg: 'SHA-1', content: 'zz' })),
            /invalid or duplicate hash/,
        ],
        [
            ...mutate((c) => (c.hashes = [{ alg: 'SHA-256', content: 'ab' }])),
            /SHA-512 does not match/,
        ],
        [...mutate((c) => delete c.properties), /missing archive-binding properties/],
        [
            ...mutate((c) => c.properties.push({ name: 'x', value: 1 })),
            /invalid or duplicate property/,
        ],
        [
            ...mutate((c) => c.properties.push({ ...c.properties[0] })),
            /invalid or duplicate property/,
        ],
        [
            ...mutate((c) => (c.properties[2].value = 'c'.repeat(40))),
            new RegExp(
                `missing archive binding '${archiveBindingProperties.commit}'`,
                'u',
            ),
        ],
        [
            ...mutate((_, s) => (s.serialNumber = 'urn:uuid:1')),
            /must not contain a serial number or timestamp/,
        ],
        [
            ...mutate((_, s) => (s.metadata.timestamp = 'now')),
            /must not contain a serial number or timestamp/,
        ],
    ];
    for (const [sbom, expected, pattern] of cases) {
        assert.throws(() => validateSbom(sbom, expected), pattern);
    }
});

test('validateSbom skips archive binding when not required', () => {
    const sbom = createBoundSbom();
    delete sbom.metadata.component.hashes;
    assert.doesNotThrow(() =>
        validateSbom(
            sbom,
            { name: '@cratis/example', version: '1.2.3' },
            { requireArchiveBinding: false },
        ),
    );
});

test('bindSbomToArchive binds, sorts and strips volatile fields', () => {
    const sbom = createBoundSbom();
    sbom.serialNumber = 'urn:uuid:1';
    sbom.metadata.timestamp = 'now';
    sbom.metadata.component.group = '@cratis';
    sbom.metadata.component.name = 'example';
    sbom.metadata.component.hashes = [
        { alg: 'SHA-256', content: 'ab' },
        { alg: 'SHA-512', content: 'c' },
    ];
    sbom.metadata.component.properties = [{ name: 'zzz', value: '1' }];
    const bound = bindSbomToArchive(sbom, sbomExpectation);
    assert.equal(bound, sbom);
    assert.equal(sbom.serialNumber, undefined);
    assert.equal(sbom.metadata.timestamp, undefined);
    assert.equal(sbom.metadata.component.group, undefined);
    assert.equal(sbom.metadata.component.name, '@cratis/example');
    assert.deepEqual(sbom.metadata.component.hashes, [
        { alg: 'SHA-256', content: 'ab' },
        { alg: 'SHA-512', content: 'a'.repeat(128) },
    ]);
    assert.deepEqual(
        sbom.metadata.component.properties.map(({ name }) => name),
        [...Object.values(archiveBindingProperties), 'zzz'].sort((l, r) =>
            l.localeCompare(r),
        ),
    );
    assert.throws(() => bindSbomToArchive({}, sbomExpectation), /CycloneDX/);
});

test('validateReleaseEvidenceIndex verifies indexed archives and SBOMs', () => {
    withTemporaryDirectory((directory) => {
        const archive = path.join(directory, 'cratis-example-1.2.3.tgz');
        writeFileSync(archive, 'bytes');
        const hashes = computeFileHashes(archive);
        const sbom = createBoundSbom();
        sbom.metadata.component.hashes = [{ alg: 'SHA-512', content: hashes.sha512 }];
        sbom.metadata.component.properties[1].value = hashes.sha512;
        sbom.metadata.component.properties[2].value = 'b'.repeat(40);
        writeFileSync(path.join(directory, 'example.sbom.json'), JSON.stringify(sbom));
        const entry = {
            name: '@cratis/example',
            version: '1.2.3',
            tarball: 'cratis-example-1.2.3.tgz',
            sbom: 'example.sbom.json',
            ...hashes,
        };
        const index = {
            schemaVersion: 1,
            publicationEnabled: false,
            commit: 'b'.repeat(40),
            packages: [entry],
        };
        assert.doesNotThrow(() => validateReleaseEvidenceIndex(index, directory));

        const invalid = [
            [{ ...index, schemaVersion: 2 }, /schema 1 and declare publicationEnabled/],
            [
                { ...index, publicationEnabled: 'no' },
                /schema 1 and declare publicationEnabled/,
            ],
            [undefined, /schema 1 and declare publicationEnabled/],
            [{ ...index, commit: 'x' }, /exactly 40 hexadecimal/],
            [{ ...index, packages: [] }, /must contain packages/],
            [
                { ...index, packages: [{ ...entry, tarball: '../x' }] },
                /Unsafe tarball filename/,
            ],
            [
                { ...index, packages: [{ ...entry, sbom: '../x' }] },
                /Unsafe SBOM filename/,
            ],
            [
                { ...index, packages: [{ ...entry, sha256: '0'.repeat(64) }] },
                /Archive hash mismatch/,
            ],
            [
                { ...index, packages: [{ ...entry, sbom: 'missing.json' }] },
                /Could not read @cratis\/example SBOM: /,
            ],
        ];
        for (const [candidate, pattern] of invalid) {
            assert.throws(
                () => validateReleaseEvidenceIndex(candidate, directory),
                pattern,
            );
        }
    });
});
