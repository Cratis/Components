// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import semver from 'semver';

const packageDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundledManifestPath = path.join(packageDirectory, 'compat-manifest.json');
const migratorPackagePath = path.join(packageDirectory, 'package.json');

const migratorPackageName = '@cratis/components.migrator';
const migrationRoles = ['source', 'target'];
const releaseStatuses = ['source-candidate', 'publication-authorized'];
const sourceComponentsRange = '>=3 <4';
const targetComponentsRange = '>=4 <5';

/** Validates the bundled release contract and the installed Components migration boundary. */
export function preflightCompatibility({
    cwd = process.cwd(),
    packageName = '@cratis/components',
} = {}) {
    const manifest = readJson(bundledManifestPath, 'bundled compatibility manifest');
    const migratorPackage = readJson(migratorPackagePath, 'migrator package manifest');
    validateBundledManifest(manifest, migratorPackage.version);

    const installedPackage = readInstalledPackage(packageName, cwd);
    const supportedWindow = findSupportedWindow(
        manifest,
        packageName,
        installedPackage.version,
    );
    assertMigratorWithinWindow(migratorPackage.version, supportedWindow);

    return {
        manifest,
        migratorVersion: migratorPackage.version,
        componentsVersion: installedPackage.version,
        migrationRole: supportedWindow.migrationRole,
    };
}

/** Validates data that must remain true for the packed migrator to run safely. */
export function validateBundledManifest(manifest, migratorVersion) {
    assertManifestHeader(manifest);
    assertMigratorVersion(manifest.toolingCompatibility?.migrator, migratorVersion);
    assertMigratorPackageEntry(manifest, migratorVersion);
    if (!hasExpectedSupportWindows(manifest)) {
        throw new Error(
            'Bundled compatibility manifest has invalid migration support windows.',
        );
    }
}

function readInstalledPackage(packageName, cwd) {
    const installedPackagePath = resolvePackageManifest(packageName, cwd);
    const installedPackage = readJson(
        installedPackagePath,
        `installed ${packageName} package manifest`,
    );
    if (installedPackage.name !== packageName) {
        throw new Error(
            `Resolved ${packageName} package manifest declares unexpected name '${installedPackage.name ?? '<missing>'}'.`,
        );
    }
    if (!isCanonicalVersion(installedPackage.version)) {
        throw new Error(
            `Installed ${packageName} has invalid version '${installedPackage.version ?? '<missing>'}'.`,
        );
    }
    return installedPackage;
}

function findSupportedWindow(manifest, packageName, componentsVersion) {
    const windows = Object.values(manifest.supportWindows).filter((window) =>
        migrationRoles.includes(window.migrationRole),
    );
    const supportedWindow = windows.find((window) =>
        semver.satisfies(componentsVersion, window.components),
    );
    if (!supportedWindow) {
        const ranges = windows.map((window) => window.components).join(' or ');
        throw new Error(
            `Installed ${packageName}@${componentsVersion} is unsupported by this codemod. ` +
                `Allowed migration Components ranges: ${ranges}.`,
        );
    }
    return supportedWindow;
}

function assertMigratorWithinWindow(migratorVersion, supportedWindow) {
    const windowMigratorRange = migratorRangeOf(supportedWindow);
    if (!satisfiesValidRange(migratorVersion, windowMigratorRange)) {
        throw new Error(
            `Migrator ${migratorVersion} is incompatible with the ${supportedWindow.migrationRole} support window tooling range '${windowMigratorRange ?? '<missing>'}'.`,
        );
    }
}

function assertManifestHeader(manifest) {
    if (!manifest || manifest.schemaVersion !== 2) {
        throw new Error('Bundled compatibility manifest has an unsupported schema.');
    }
    if (!releaseStatuses.includes(manifest.releaseStatus)) {
        throw new Error('Bundled compatibility manifest has an invalid releaseStatus.');
    }
}

function assertMigratorVersion(migratorRange, migratorVersion) {
    if (!isValidRange(migratorRange)) {
        throw new Error('Bundled compatibility manifest has an invalid migrator range.');
    }
    if (!isCanonicalVersion(migratorVersion)) {
        throw new Error(`Migrator package has invalid version '${migratorVersion}'.`);
    }
    if (!semver.satisfies(migratorVersion, migratorRange)) {
        throw new Error(
            `Migrator package version ${migratorVersion} is outside bundled range '${migratorRange}'.`,
        );
    }
}

function assertMigratorPackageEntry(manifest, migratorVersion) {
    const packages = Array.isArray(manifest.packages) ? manifest.packages : [];
    const packageEntry = packages.find((entry) => entry?.name === migratorPackageName);
    if (packageEntry?.version !== migratorVersion) {
        throw new Error(
            `Bundled compatibility manifest pins ${migratorPackageName} at ${packageEntry?.version ?? '<missing>'} but this package is ${migratorVersion}. ` +
                'This is a packaging defect in this migrator release, not a problem with your project. ' +
                'Report it at https://github.com/Cratis/Components/issues.',
        );
    }
    if (
        packageEntry.independentRelease !== false ||
        !satisfiesValidRange(migratorVersion, packageEntry.releaseMajorRange)
    ) {
        throw new Error(
            'Bundled compatibility manifest has stale migrator package metadata.',
        );
    }
}

function hasExpectedSupportWindows(manifest) {
    const windows = Object.values(manifest.supportWindows ?? {});
    const sourceWindows = windowsWithRole(windows, 'source');
    const targetWindows = windowsWithRole(windows, 'target');
    return (
        hasOneSourceAndOneTarget(windows, sourceWindows, targetWindows) &&
        hasExpectedComponentsRanges(manifest, sourceWindows[0], targetWindows[0]) &&
        windows.every(hasValidRanges)
    );
}

function windowsWithRole(windows, role) {
    return windows.filter((window) => window?.migrationRole === role);
}

function hasOneSourceAndOneTarget(windows, sourceWindows, targetWindows) {
    return (
        windows.length === 2 && sourceWindows.length === 1 && targetWindows.length === 1
    );
}

function hasExpectedComponentsRanges(manifest, sourceWindow, targetWindow) {
    return (
        sourceWindow.components === sourceComponentsRange &&
        sourceWindow.migrationTarget === targetComponentsRange &&
        targetWindow.components === targetComponentsRange &&
        manifest.toolingCompatibility?.componentsCore === targetComponentsRange
    );
}

function hasValidRanges(window) {
    return Boolean(
        isValidRange(window?.components) && isValidRange(migratorRangeOf(window)),
    );
}

function migratorRangeOf(window) {
    return typeof window?.tooling === 'string' ? window.tooling : window?.tooling?.migrator;
}

function satisfiesValidRange(version, range) {
    return Boolean(isValidRange(range) && semver.satisfies(version, range));
}

// An empty or non-string range is treated by semver as "any version"; a release contract
// must never mean that.
function isValidRange(range) {
    return typeof range === 'string' && range.trim() !== '' && Boolean(semver.validRange(range));
}

function isCanonicalVersion(version) {
    return typeof version === 'string' && semver.valid(version) === version;
}

function resolvePackageManifest(packageName, cwd) {
    try {
        const requireFromCwd = createRequire(
            path.join(path.resolve(cwd), 'package.json'),
        );
        return requireFromCwd.resolve(`${packageName}/package.json`);
    } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(
            `Could not resolve installed ${packageName} from '${path.resolve(cwd)}'. ` +
                `Install a supported Components 3 or Components 4 package before running the codemod. ${detail}`,
            { cause: error },
        );
    }
}

function readJson(filePath, description) {
    try {
        return JSON.parse(readFileSync(filePath, 'utf8'));
    } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(`Could not read ${description}: ${detail}`, { cause: error });
    }
}
