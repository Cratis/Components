// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { preflightCompatibility, validateBundledManifest } from '../lib/compatibility.js';
import compatibilityManifest from '../compat-manifest.json' with { type: 'json' };
import migratorPackage from '../package.json' with { type: 'json' };

const bundledFileOverrides = vi.hoisted(() => new Map());

vi.mock('node:fs', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        readFileSync: (filePath, ...rest) => {
            const override = bundledFileOverrides.get(String(filePath));
            if (override instanceof Error) throw override;
            return override ?? actual.readFileSync(filePath, ...rest);
        },
    };
});

const migratorDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundledManifestPath = path.join(migratorDirectory, 'compat-manifest.json');
const migratorPackagePath = path.join(migratorDirectory, 'package.json');

const temporaryDirectories = [];

afterEach(() => {
    bundledFileOverrides.clear();
    for (const directory of temporaryDirectories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});

const createDirectory = () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'cratis-compatibility-'));
    temporaryDirectories.push(directory);
    return directory;
};

const createInstalledPackage = (packageName, manifest) => {
    const directory = createDirectory();
    const packageDirectory = path.join(directory, 'node_modules', ...packageName.split('/'));
    mkdirSync(packageDirectory, { recursive: true });
    writeFileSync(
        path.join(packageDirectory, 'package.json'),
        `${JSON.stringify({ ...manifest, exports: { './package.json': './package.json' } })}\n`,
    );
    return directory;
};

const createConsumer = (version) =>
    createInstalledPackage('@cratis/components', { name: '@cratis/components', version });

const overrideBundledManifest = (change) => {
    const manifest = structuredClone(compatibilityManifest);
    change(manifest);
    bundledFileOverrides.set(bundledManifestPath, JSON.stringify(manifest));
};

const migratorEntry = (manifest) =>
    manifest.packages.find(({ name }) => name === '@cratis/components.migrator');

const changedManifest = (change) => {
    const manifest = structuredClone(compatibilityManifest);
    change(manifest);
    return manifest;
};

const thrownBy = (action) => {
    try {
        action();
    } catch (error) {
        return error;
    }
    return undefined;
};

describe('compatibility preflight', () => {
    it.each([
        ['3.6.1', 'source'],
        ['4.0.0', 'target'],
    ])('accepts Components %s as a migration %s', (version, role) => {
        expect(preflightCompatibility({ cwd: createConsumer(version) })).toMatchObject({
            componentsVersion: version,
            migrationRole: role,
        });
    });

    it('rejects an unsupported Components version', () => {
        expect(() => preflightCompatibility({ cwd: createConsumer('5.0.0') })).toThrow(
            '@cratis/components@5.0.0 is unsupported',
        );
    });

    it('rejects an absent Components package', () => {
        const directory = mkdtempSync(path.join(tmpdir(), 'cratis-compatibility-'));
        temporaryDirectories.push(directory);
        expect(() => preflightCompatibility({ cwd: directory })).toThrow(
            'Could not resolve installed @cratis/components',
        );
    });

    it('accepts bundled migrator metadata at a bumped version', () => {
        const bumped = structuredClone(compatibilityManifest);
        bumped.packages.find(
            ({ name }) => name === '@cratis/components.migrator',
        ).version = '4.99.0';
        expect(() => validateBundledManifest(bumped, '4.99.0')).not.toThrow();
    });

    it('rejects mismatched bundled migrator metadata as a packaging defect', () => {
        const stale = structuredClone(compatibilityManifest);
        expect(() => validateBundledManifest(stale, '4.99.0')).toThrow(
            /pins @cratis\/components\.migrator at 4\.0\.0 but this package is 4\.99\.0\. This is a packaging defect/u,
        );
    });

    it('rejects independent release metadata even when the bundled migrator version matches', () => {
        const stale = structuredClone(compatibilityManifest);
        stale.packages.find(
            ({ name }) => name === '@cratis/components.migrator',
        ).independentRelease = true;

        expect(() => validateBundledManifest(stale, '4.0.0')).toThrow(
            /stale migrator package metadata/u,
        );
    });

    it('rejects an invalid support-window tooling range', () => {
        const invalid = structuredClone(compatibilityManifest);
        invalid.supportWindows.components3.tooling = 'not-a-range';

        expect(() => validateBundledManifest(invalid, '4.0.0')).toThrow(
            'invalid migration support windows',
        );
    });

    it('rejects a manifest that expands the Components 3 source window', () => {
        const invalid = structuredClone(compatibilityManifest);
        invalid.supportWindows.components3.components = '>=2 <4';

        expect(() => validateBundledManifest(invalid, '4.0.0')).toThrow(
            'invalid migration support windows',
        );
    });

    it('rejects a manifest without the Components 4 target window', () => {
        const invalid = structuredClone(compatibilityManifest);
        delete invalid.supportWindows.components4;

        expect(() => validateBundledManifest(invalid, '4.0.0')).toThrow(
            'invalid migration support windows',
        );
    });
});

describe('bundled manifest validation', () => {
    const currentVersion = migratorPackage.version;

    it.each([
        ['the generated manifest', () => {}],
        ['a source-candidate release status', (manifest) => {
            manifest.releaseStatus = 'source-candidate';
        }],
        ['a Components 4 tooling range written as a string', (manifest) => {
            manifest.supportWindows.components4.tooling = '>=4 <5';
        }],
        ['a Components 3 tooling range written as an object', (manifest) => {
            manifest.supportWindows.components3.tooling = { migrator: '>=4 <5' };
        }],
    ])('accepts %s', (_, change) => {
        expect(() => validateBundledManifest(changedManifest(change), currentVersion)).not.toThrow();
    });

    it.each([
        ['a missing manifest', null, 'unsupported schema'],
        ['an undefined manifest', undefined, 'unsupported schema'],
    ])('rejects %s', (_, manifest, expected) => {
        expect(() => validateBundledManifest(manifest, currentVersion)).toThrow(expected);
    });

    it.each([
        ['an older schema version', (manifest) => {
            manifest.schemaVersion = 1;
        }, 'unsupported schema'],
        ['a textual schema version', (manifest) => {
            manifest.schemaVersion = '2';
        }, 'unsupported schema'],
        ['an unknown release status', (manifest) => {
            manifest.releaseStatus = 'draft';
        }, 'invalid releaseStatus'],
        ['a missing release status', (manifest) => {
            delete manifest.releaseStatus;
        }, 'invalid releaseStatus'],
        ['an invalid migrator tooling range', (manifest) => {
            manifest.toolingCompatibility.migrator = 'not-a-range';
        }, 'invalid migrator range'],
        ['missing tooling compatibility', (manifest) => {
            delete manifest.toolingCompatibility;
        }, 'invalid migrator range'],
        ['an empty migrator tooling range', (manifest) => {
            manifest.toolingCompatibility.migrator = '';
        }, 'invalid migrator range'],
        ['a missing release major range', (manifest) => {
            delete migratorEntry(manifest).releaseMajorRange;
        }, 'stale migrator package metadata'],
        ['an empty release major range', (manifest) => {
            migratorEntry(manifest).releaseMajorRange = '';
        }, 'stale migrator package metadata'],
        ['a null package list', (manifest) => {
            manifest.packages = null;
        }, `pins @cratis/components.migrator at <missing> but this package is ${currentVersion}.`],
        ['a non-list package list', (manifest) => {
            manifest.packages = { name: '@cratis/components.migrator' };
        }, `pins @cratis/components.migrator at <missing> but this package is ${currentVersion}.`],
        ['a null package entry', (manifest) => {
            manifest.packages = [null];
        }, `pins @cratis/components.migrator at <missing> but this package is ${currentVersion}.`],
        ['a null support window', (manifest) => {
            manifest.supportWindows.components3 = null;
        }, 'invalid migration support windows'],
        ['a non-object support window', (manifest) => {
            manifest.supportWindows.components3 = 'x';
        }, 'invalid migration support windows'],
        ['a missing package list', (manifest) => {
            delete manifest.packages;
        }, `pins @cratis/components.migrator at <missing> but this package is ${currentVersion}.`],
        ['a package list without the migrator', (manifest) => {
            manifest.packages = manifest.packages.filter(
                ({ name }) => name !== '@cratis/components.migrator',
            );
        }, `pins @cratis/components.migrator at <missing> but this package is ${currentVersion}.`],
        ['migrator metadata without an independent-release flag', (manifest) => {
            delete migratorEntry(manifest).independentRelease;
        }, 'stale migrator package metadata'],
        ['migrator metadata with a release major range that excludes the package', (manifest) => {
            migratorEntry(manifest).releaseMajorRange = '>=5 <6';
        }, 'stale migrator package metadata'],
        ['missing support windows', (manifest) => {
            delete manifest.supportWindows;
        }, 'invalid migration support windows'],
        ['a third support window', (manifest) => {
            manifest.supportWindows.components5 = structuredClone(manifest.supportWindows.components4);
            manifest.supportWindows.components5.migrationRole = 'future';
        }, 'invalid migration support windows'],
        ['two source windows', (manifest) => {
            manifest.supportWindows.components4.migrationRole = 'source';
        }, 'invalid migration support windows'],
        ['a source window with another role', (manifest) => {
            manifest.supportWindows.components3.migrationRole = 'legacy';
        }, 'invalid migration support windows'],
        ['a target window with another role', (manifest) => {
            manifest.supportWindows.components4.migrationRole = 'current';
        }, 'invalid migration support windows'],
        ['a source window with another migration target', (manifest) => {
            manifest.supportWindows.components3.migrationTarget = '>=4 <6';
        }, 'invalid migration support windows'],
        ['a target window with other Components versions', (manifest) => {
            manifest.supportWindows.components4.components = '>=4 <6';
        }, 'invalid migration support windows'],
        ['another Components core tooling range', (manifest) => {
            manifest.toolingCompatibility.componentsCore = '>=4 <6';
        }, 'invalid migration support windows'],
        ['a missing Components core tooling range', (manifest) => {
            delete manifest.toolingCompatibility.componentsCore;
        }, 'invalid migration support windows'],
        ['an invalid Components 4 migrator tooling range', (manifest) => {
            manifest.supportWindows.components4.tooling.migrator = 'not-a-range';
        }, 'invalid migration support windows'],
        ['a missing Components 4 migrator tooling range', (manifest) => {
            delete manifest.supportWindows.components4.tooling.migrator;
        }, 'invalid migration support windows'],
        ['a missing Components 3 tooling range', (manifest) => {
            delete manifest.supportWindows.components3.tooling;
        }, 'invalid migration support windows'],
    ])('rejects %s', (_, change, expected) => {
        expect(() => validateBundledManifest(changedManifest(change), currentVersion)).toThrow(
            expected,
        );
    });

    it.each([
        ['a leading v', `v${currentVersion}`, `Migrator package has invalid version 'v${currentVersion}'.`],
        ['a partial version', '4.0', "Migrator package has invalid version '4.0'."],
        ['no version', undefined, "Migrator package has invalid version 'undefined'."],
        ['a null version', null, "Migrator package has invalid version 'null'."],
        ['a version outside the migrator range', '5.0.0', "Migrator package version 5.0.0 is outside bundled range '>=4 <5'."],
    ])('rejects a migrator version with %s', (_, version, expected) => {
        expect(thrownBy(() => validateBundledManifest(compatibilityManifest, version))?.message).toBe(
            expected,
        );
    });

    it.each([
        ['schema before release status', (manifest) => {
            manifest.schemaVersion = 1;
            manifest.releaseStatus = 'draft';
        }, currentVersion, 'unsupported schema'],
        ['release status before migrator range', (manifest) => {
            manifest.releaseStatus = 'draft';
            manifest.toolingCompatibility.migrator = 'not-a-range';
        }, currentVersion, 'invalid releaseStatus'],
        ['migrator range before migrator version', (manifest) => {
            manifest.toolingCompatibility.migrator = 'not-a-range';
        }, 'v4', 'invalid migrator range'],
        ['bundled range before package pin', () => {}, '5.0.0', 'outside bundled range'],
        ['package pin before release metadata', (manifest) => {
            migratorEntry(manifest).independentRelease = true;
        }, '4.99.0', 'pins @cratis/components.migrator'],
        ['release metadata before support windows', (manifest) => {
            migratorEntry(manifest).independentRelease = true;
            delete manifest.supportWindows;
        }, currentVersion, 'stale migrator package metadata'],
    ])('reports %s', (_, change, version, expected) => {
        expect(() => validateBundledManifest(changedManifest(change), version)).toThrow(expected);
    });
});

describe('installed package preflight', () => {
    it('returns the bundled manifest, both versions and the migration role', () => {
        expect(preflightCompatibility({ cwd: createConsumer('3.6.1') })).toEqual({
            manifest: compatibilityManifest,
            migratorVersion: migratorPackage.version,
            componentsVersion: '3.6.1',
            migrationRole: 'source',
        });
    });

    it('reports the version of the migrator package itself', () => {
        bundledFileOverrides.set(
            migratorPackagePath,
            JSON.stringify({ ...migratorPackage, version: '4.99.0' }),
        );
        overrideBundledManifest((manifest) => {
            migratorEntry(manifest).version = '4.99.0';
        });
        expect(preflightCompatibility({ cwd: createConsumer('4.0.0') }).migratorVersion).toBe(
            '4.99.0',
        );
    });

    it('resolves a configured package name', () => {
        const cwd = createInstalledPackage('@example/ui', { name: '@example/ui', version: '4.2.0' });
        expect(preflightCompatibility({ cwd, packageName: '@example/ui' })).toMatchObject({
            componentsVersion: '4.2.0',
            migrationRole: 'target',
        });
    });

    it('resolves the package from a relative working directory', () => {
        const cwd = path.relative(process.cwd(), createConsumer('4.0.0'));
        expect(preflightCompatibility({ cwd }).componentsVersion).toBe('4.0.0');
    });

    it.each([
        ['another package name', { name: '@cratis/other', version: '4.0.0' }, "Resolved @cratis/components package manifest declares unexpected name '@cratis/other'."],
        ['no package name', { version: '4.0.0' }, "Resolved @cratis/components package manifest declares unexpected name '<missing>'."],
        ['a non-canonical version', { name: '@cratis/components', version: 'v4.0.0' }, "Installed @cratis/components has invalid version 'v4.0.0'."],
        ['no version', { name: '@cratis/components' }, "Installed @cratis/components has invalid version '<missing>'."],
        ['a prerelease of a supported major', { name: '@cratis/components', version: '4.1.0-beta.1' }, 'Installed @cratis/components@4.1.0-beta.1 is unsupported by this codemod. Allowed migration Components ranges: >=3 <4 or >=4 <5.'],
        ['an older major', { name: '@cratis/components', version: '2.9.0' }, 'Installed @cratis/components@2.9.0 is unsupported by this codemod. Allowed migration Components ranges: >=3 <4 or >=4 <5.'],
    ])('rejects an installed manifest with %s', (_, manifest, expected) => {
        const cwd = createInstalledPackage('@cratis/components', manifest);
        expect(thrownBy(() => preflightCompatibility({ cwd }))?.message).toBe(expected);
    });

    it('rejects an installed manifest that cannot be read after resolution', () => {
        const cwd = createConsumer('4.0.0');
        bundledFileOverrides.set(
            realpathSync(path.join(cwd, 'node_modules', '@cratis', 'components', 'package.json')),
            new Error('disk failure'),
        );
        expect(thrownBy(() => preflightCompatibility({ cwd }))?.message).toBe(
            'Could not read installed @cratis/components package manifest: disk failure',
        );
    });

    it('explains how to install a supported package when none resolves', () => {
        const cwd = createDirectory();
        const prefix =
            `Could not resolve installed @cratis/components from '${cwd}'. ` +
            'Install a supported Components 3 or Components 4 package before running the codemod. ';
        const message = thrownBy(() => preflightCompatibility({ cwd }))?.message;
        expect(message?.slice(0, prefix.length)).toBe(prefix);
        expect(message?.length).toBeGreaterThan(prefix.length);
    });

    it.each([
        ['bundled compatibility manifest', bundledManifestPath],
        ['migrator package manifest', migratorPackagePath],
    ])('rejects an unreadable %s', (description, filePath) => {
        bundledFileOverrides.set(filePath, new Error('disk failure'));
        expect(thrownBy(() => preflightCompatibility({ cwd: createConsumer('4.0.0') }))?.message).toBe(
            `Could not read ${description}: disk failure`,
        );
    });

    it('rejects a bundled manifest that is not JSON', () => {
        bundledFileOverrides.set(bundledManifestPath, '{ not json');
        expect(() => preflightCompatibility({ cwd: createConsumer('4.0.0') })).toThrow(
            'Could not read bundled compatibility manifest: ',
        );
    });

    it('validates the bundled manifest before resolving the installed package', () => {
        overrideBundledManifest((manifest) => {
            manifest.schemaVersion = 1;
        });
        expect(() => preflightCompatibility({ cwd: createDirectory() })).toThrow(
            'unsupported schema',
        );
    });

    it('validates the bundled manifest against the migrator package version', () => {
        bundledFileOverrides.set(
            migratorPackagePath,
            JSON.stringify({ ...migratorPackage, version: '4.99.0' }),
        );
        expect(() => preflightCompatibility({ cwd: createConsumer('4.0.0') })).toThrow(
            'pins @cratis/components.migrator at 4.0.0 but this package is 4.99.0.',
        );
    });

    it.each([
        ['3.6.1', 'source', (manifest) => {
            manifest.supportWindows.components3.tooling = '>=5 <6';
        }],
        ['4.0.0', 'target', (manifest) => {
            manifest.supportWindows.components4.tooling.migrator = '>=5 <6';
        }],
    ])('rejects Components %s when the %s window tooling excludes the migrator', (version, role, change) => {
        overrideBundledManifest(change);
        expect(thrownBy(() => preflightCompatibility({ cwd: createConsumer(version) }))?.message).toBe(
            `Migrator ${migratorPackage.version} is incompatible with the ${role} support window tooling range '>=5 <6'.`,
        );
    });

    it('checks only the tooling range of the matching window', () => {
        overrideBundledManifest((manifest) => {
            manifest.supportWindows.components3.tooling = '>=5 <6';
        });
        expect(preflightCompatibility({ cwd: createConsumer('4.0.0') }).migrationRole).toBe('target');
    });
});
