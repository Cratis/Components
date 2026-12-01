// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

export const archiveBindingProperties = Object.freeze({
    archiveFilename: 'urn:cratis:components:release-evidence:archive-filename',
    archiveSha512: 'urn:cratis:components:release-evidence:archive-sha512',
    commit: 'urn:cratis:components:release-evidence:commit',
});

const maximumCompressedArchiveBytes = 32 * 1024 * 1024;
const maximumDecompressedArchiveBytes = 32 * 1024 * 1024;

const isString = (value) => typeof value === 'string';
const isNonEmptyString = (value) => isString(value) && value.length > 0;
const isNonEmptyArray = (value) => Array.isArray(value) && value.length > 0;
const matchesPattern = (pattern) => (value) => isString(value) && pattern.test(value);
const satisfiesAll = (value, predicates) => predicates.every((check) => check(value));
const satisfiesAny = (value, predicates) => predicates.some((check) => check(value));
const nameOrMissing = (value) => value?.name ?? '<missing>';

export function validateCommit(commit) {
    if (!matchesPattern(/^[0-9a-f]{40}$/iu)(commit)) {
        throw new Error('Commit must be exactly 40 hexadecimal characters.');
    }
    return commit.toLowerCase();
}

const safeFilenameChecks = [
    matchesPattern(/^[a-z0-9][a-z0-9._-]*$/iu),
    (filename) => filename !== '.' && filename !== '..',
    (filename) => path.posix.basename(filename) === filename,
    (filename) => path.win32.basename(filename) === filename,
];

export function validateSafeFilename(filename, description = 'filename') {
    if (!satisfiesAll(filename, safeFilenameChecks)) {
        throw new Error(`Unsafe ${description} '${String(filename)}'.`);
    }
    return filename;
}

export function packageArtifactStem(packageName, version) {
    if (!matchesPattern(/^@[a-z0-9._-]+\/[a-z0-9._-]+$/iu)(packageName)) {
        throw new Error(`Unsafe package name '${String(packageName)}'.`);
    }
    if (!matchesPattern(/^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/u)(version)) {
        throw new Error(`Unsafe package version '${String(version)}'.`);
    }
    return validateSafeFilename(
        `${packageName.slice(1).replace('/', '-')}-${version}`,
        'artifact stem',
    );
}

const isNewPackageEntry = (entriesByName) => (entry) =>
    satisfiesAll(entry, [
        (candidate) => candidate,
        (candidate) => isString(candidate.name),
        (candidate) => !entriesByName.has(candidate.name),
    ]);

const indexPackageEntries = (entries) => {
    const entriesByName = new Map();
    for (const entry of entries) {
        if (!isNewPackageEntry(entriesByName)(entry)) {
            throw new Error(
                `Compatibility metadata contains an invalid or duplicate package entry '${nameOrMissing(entry)}'.`,
            );
        }
        entriesByName.set(entry.name, entry);
    }
    return entriesByName;
};

const requirePackageOrder = (compatibilityManifest) => {
    const packageOrder = compatibilityManifest.gaScope?.publicPackages;
    if (!isNonEmptyArray(packageOrder)) {
        throw new Error('Compatibility metadata must define gaScope.publicPackages.');
    }
    return packageOrder;
};

const requirePackageEntries = (compatibilityManifest) => {
    const entries = compatibilityManifest.packages;
    if (!Array.isArray(entries)) {
        throw new Error('Compatibility metadata must define package entries.');
    }
    return entries;
};

const selectPackageEntry = (packageName, seen, entriesByName) => {
    if (!isString(packageName) || seen.has(packageName)) {
        throw new Error(
            `gaScope.publicPackages contains an invalid or duplicate package '${String(packageName)}'.`,
        );
    }
    seen.add(packageName);
    const entry = entriesByName.get(packageName);
    if (!entry) {
        throw new Error(`gaScope package '${packageName}' has no compatibility entry.`);
    }
    return entry;
};

export function selectReleasePackages(compatibilityManifest) {
    const packageOrder = requirePackageOrder(compatibilityManifest);
    const entriesByName = indexPackageEntries(
        requirePackageEntries(compatibilityManifest),
    );
    const seen = new Set();
    return packageOrder.map((packageName) =>
        selectPackageEntry(packageName, seen, entriesByName),
    );
}

export function computeFileHashes(filePath) {
    const contents = fs.readFileSync(filePath);
    return {
        sha256: createHash('sha256').update(contents).digest('hex'),
        sha512: createHash('sha512').update(contents).digest('hex'),
    };
}

export function assertFileHashes(filePath, expected) {
    const actual = computeFileHashes(filePath);
    if (actual.sha256 !== expected.sha256 || actual.sha512 !== expected.sha512) {
        throw new Error(`Archive hash mismatch for '${path.basename(filePath)}'.`);
    }
}

const readJsonFile = (filePath, description) => {
    try {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (error) {
        throw new Error(
            `Could not read ${description}: ${error instanceof Error ? error.message : String(error)}.`,
            { cause: error },
        );
    }
};

const readNullTerminated = (buffer) => {
    const end = buffer.indexOf(0);
    return buffer.subarray(0, end < 0 ? buffer.length : end).toString('utf8');
};

const readTarNumber = (buffer, field) => {
    if ((buffer[0] & 0x80) !== 0) {
        throw new Error(`Unsupported binary tar ${field}.`);
    }
    const value = readNullTerminated(buffer).trim();
    if (value === '') return 0;
    if (!/^[0-7]+$/u.test(value)) throw new Error(`Invalid tar ${field}.`);
    const parsed = Number.parseInt(value, 8);
    if (!Number.isSafeInteger(parsed) || parsed < 0)
        throw new Error(`Invalid tar ${field}.`);
    return parsed;
};

const validateTarChecksum = (header) => {
    const expected = readTarNumber(header.subarray(148, 156), 'checksum');
    let actual = 0;
    for (let index = 0; index < header.length; index += 1) {
        actual += index >= 148 && index < 156 ? 0x20 : header[index];
    }
    if (actual !== expected) throw new Error('Invalid tar header checksum.');
};

const parsePaxLength = (buffer, offset, separator) => {
    const lengthText = buffer.subarray(offset, separator).toString('ascii');
    if (!/^[1-9][0-9]*$/u.test(lengthText)) throw new Error('Invalid PAX record length.');
    return Number.parseInt(lengthText, 10);
};

const paxRecordFitsBuffer = (buffer, recordEnd) =>
    recordEnd <= buffer.length && buffer[recordEnd - 1] === 0x0a;

const parsePaxRecord = (buffer, offset) => {
    const separator = buffer.indexOf(0x20, offset);
    if (separator < 0) throw new Error('Invalid PAX record.');
    const length = parsePaxLength(buffer, offset, separator);
    const recordEnd = offset + length;
    if (!Number.isSafeInteger(length) || !paxRecordFitsBuffer(buffer, recordEnd)) {
        throw new Error('Invalid PAX record bounds.');
    }
    const record = buffer.subarray(separator + 1, recordEnd - 1).toString('utf8');
    const equals = record.indexOf('=');
    if (equals <= 0) throw new Error('Invalid PAX record value.');
    return { key: record.slice(0, equals), value: record.slice(equals + 1), recordEnd };
};

const parsePax = (buffer) => {
    const values = {};
    let offset = 0;
    while (offset < buffer.length) {
        const { key, value, recordEnd } = parsePaxRecord(buffer, offset);
        values[key] = value;
        offset = recordEnd;
    }
    return values;
};

const unsafeArchivePathChecks = [
    (entryPath) => !isNonEmptyString(entryPath),
    (entryPath) => entryPath.includes('\\'),
    (entryPath) => entryPath.includes('\0'),
    (entryPath) => path.posix.isAbsolute(entryPath),
    (entryPath) => /^[a-z]:/iu.test(entryPath),
];

const unsafePathSegments = new Set(['', '.', '..']);

function validateArchivePath(entryPath) {
    if (satisfiesAny(entryPath, unsafeArchivePathChecks)) {
        throw new Error(`Unsafe archive path '${String(entryPath)}'.`);
    }
    if (entryPath.split('/').some((segment) => unsafePathSegments.has(segment))) {
        throw new Error(`Unsafe archive path '${entryPath}'.`);
    }
    return entryPath;
}

const sizeLimitIndicators = [
    (error) => error.code === 'ERR_BUFFER_TOO_LARGE',
    (error) => error.message.includes('larger than'),
];

const isSizeLimitError = (error) =>
    error instanceof Error && satisfiesAny(error, sizeLimitIndicators);

const decompressArchive = (compressedArchive) => {
    if (compressedArchive.length > maximumCompressedArchiveBytes) {
        throw new Error('Packed archive exceeds the compressed size limit.');
    }
    try {
        return gunzipSync(compressedArchive, {
            maxOutputLength: maximumDecompressedArchiveBytes,
        });
    } catch (error) {
        if (isSizeLimitError(error)) {
            throw new Error('Packed archive exceeds the decompressed size limit.', {
                cause: error,
            });
        }
        throw error;
    }
};

const tarBlockSize = 512;

const readTarEntry = (archive, header, offset) => {
    validateTarChecksum(header);
    const size = readTarNumber(header.subarray(124, 136), 'entry size');
    const dataStart = offset + tarBlockSize;
    const dataEnd = dataStart + size;
    const nextOffset = dataStart + Math.ceil(size / tarBlockSize) * tarBlockSize;
    if (dataEnd > archive.length || nextOffset > archive.length) {
        throw new Error('Tar entry exceeds archive bounds.');
    }
    return {
        header,
        type: String.fromCharCode(header[156] || 0),
        name: readNullTerminated(header.subarray(0, 100)),
        prefix: readNullTerminated(header.subarray(345, 500)),
        data: archive.subarray(dataStart, dataEnd),
        nextOffset,
    };
};

const assertNothingAfterEndMarker = (archive, offset) => {
    if (archive.subarray(offset).some((byte) => byte !== 0)) {
        throw new Error('Tar archive contains non-zero data after its end marker.');
    }
};

const entryNameFor = ({ name, prefix }, { pax, longName }) =>
    pax.path ?? longName ?? (prefix ? `${prefix}/${name}` : name);

const metaEntryHandlers = new Map([
    [
        'L',
        (entry, state) => {
            state.longName = readNullTerminated(entry.data);
        },
    ],
    [
        'x',
        (entry, state) => {
            state.pax = parsePax(entry.data);
        },
    ],
    ['g', () => {}],
]);

const linkEntryTypes = new Set(['1', '2']);

const toDataEntry = (entry, state) => {
    const entryName = entryNameFor(entry, state);
    state.longName = undefined;
    state.pax = {};
    validateArchivePath(entryName);
    if (linkEntryTypes.has(entry.type)) {
        validateArchivePath(readNullTerminated(entry.header.subarray(157, 257)));
    }
    return { name: entryName, type: entry.type, data: entry.data };
};

function* iterateTarEntries(archive) {
    const state = { longName: undefined, pax: {} };
    let offset = 0;

    while (offset + tarBlockSize <= archive.length) {
        const header = archive.subarray(offset, offset + tarBlockSize);
        if (header.every((byte) => byte === 0)) {
            assertNothingAfterEndMarker(archive, offset);
            return;
        }
        const entry = readTarEntry(archive, header, offset);
        offset = entry.nextOffset;

        const metaHandler = metaEntryHandlers.get(entry.type);
        if (metaHandler) {
            metaHandler(entry, state);
            continue;
        }
        yield toDataEntry(entry, state);
    }

    throw new Error('Tar archive has no end marker.');
}

const parsePackedManifest = (entry, existingManifest) => {
    if (entry.type !== '\0' && entry.type !== '0') {
        throw new Error('Packed package.json must be a regular archive entry.');
    }
    if (existingManifest)
        throw new Error('Archive contains duplicate package/package.json entries.');
    try {
        return JSON.parse(entry.data.toString('utf8'));
    } catch (error) {
        throw new Error(
            `Packed package.json is invalid JSON: ${error instanceof Error ? error.message : String(error)}.`,
            { cause: error },
        );
    }
};

export function readPackedPackageJson(archivePath) {
    const archive = decompressArchive(fs.readFileSync(archivePath));
    let packedManifest;
    for (const entry of iterateTarEntries(archive)) {
        if (entry.name === 'package/package.json') {
            packedManifest = parsePackedManifest(entry, packedManifest);
        }
    }
    if (!packedManifest) throw new Error('Archive is missing package/package.json.');
    return packedManifest;
}

const packedIdentityChecks = [
    (packed, entry) => packed?.name === entry.name,
    (packed, entry) => packed?.version === entry.version,
    (packed) => packed?.private !== true,
    (packed, entry) => packed?.publishConfig?.access === entry.packageAccess,
    (_, entry) => entry.packageAccess === 'public',
    (_, entry) => entry.private === false,
];

const packedIdentityMatches = (packedPackage, compatibilityEntry) =>
    packedIdentityChecks.every((check) => check(packedPackage, compatibilityEntry));

export function validatePackedIdentity(packedPackage, compatibilityEntry) {
    if (!packedIdentityMatches(packedPackage, compatibilityEntry)) {
        throw new Error(
            `Packed package identity/access does not match compatibility metadata for '${compatibilityEntry.name}'.`,
        );
    }
}

const componentPackageName = (component) => {
    if (typeof component?.name !== 'string') return undefined;
    return typeof component.group === 'string' && component.group.length > 0
        ? `${component.group}/${component.name}`
        : component.name;
};

const collectComponentReferences = (sbom) => {
    const components = [sbom.metadata.component, ...(sbom.components ?? [])];
    const references = new Set();
    for (const component of components) {
        const reference = component?.['bom-ref'];
        if (!isNonEmptyString(reference) || references.has(reference)) {
            throw new Error('Every SBOM component must have a unique non-empty bom-ref.');
        }
        references.add(reference);
    }
    return references;
};

const validateDependsOn = (dependency, references) => {
    const dependsOn = dependency.dependsOn ?? [];
    if (
        !Array.isArray(dependsOn) ||
        dependsOn.some((reference) => !references.has(reference))
    ) {
        throw new Error(
            `SBOM dependency '${dependency.ref}' contains an invalid dependsOn reference.`,
        );
    }
    if (new Set(dependsOn).size !== dependsOn.length) {
        throw new Error(
            `SBOM dependency '${dependency.ref}' contains a duplicate dependsOn reference.`,
        );
    }
};

const requireSbomArrays = (sbom) => {
    if (!Array.isArray(sbom.dependencies))
        throw new Error('SBOM dependencies must be an array.');
    if (sbom.components !== undefined && !Array.isArray(sbom.components)) {
        throw new Error('SBOM components must be an array when present.');
    }
};

const validateDependencyEntry = (dependency, references, dependencyRefs) => {
    const isNewKnownReference = (reference) =>
        isString(reference) &&
        references.has(reference) &&
        !dependencyRefs.has(reference);
    if (!isNewKnownReference(dependency?.ref)) {
        throw new Error(
            `SBOM contains an invalid dependency ref '${dependency?.ref ?? '<missing>'}'.`,
        );
    }
    dependencyRefs.add(dependency.ref);
    validateDependsOn(dependency, references);
};

const validateDependencyReferences = (sbom) => {
    requireSbomArrays(sbom);
    const references = collectComponentReferences(sbom);
    const dependencyRefs = new Set();
    for (const dependency of sbom.dependencies) {
        validateDependencyEntry(dependency, references, dependencyRefs);
    }
    if (!dependencyRefs.has(sbom.metadata.component['bom-ref'])) {
        throw new Error('SBOM dependencies do not include the metadata component.');
    }
};

const validateRootComponent = (component, expected) => {
    if (!component || component.type !== 'library')
        throw new Error('SBOM metadata.component must be a library.');
    if (
        componentPackageName(component) !== expected.name ||
        component.version !== expected.version
    ) {
        throw new Error(
            `SBOM root component is not '${expected.name}@${expected.version}'.`,
        );
    }
};

const isValidHash = (hash, hashAlgorithms) =>
    satisfiesAll(hash, [
        (candidate) => isString(candidate?.alg),
        (candidate) => matchesPattern(/^[0-9a-f]+$/iu)(candidate.content),
        (candidate) => !hashAlgorithms.has(candidate.alg),
    ]);

const validateRootHashes = (component, expected) => {
    if (!isNonEmptyArray(component.hashes)) {
        throw new Error('SBOM root component is missing hashes.');
    }
    const hashAlgorithms = new Set();
    for (const hash of component.hashes) {
        if (!isValidHash(hash, hashAlgorithms)) {
            throw new Error('SBOM root component contains an invalid or duplicate hash.');
        }
        hashAlgorithms.add(hash.alg);
    }
    const sha512 = component.hashes.find(({ alg }) => alg === 'SHA-512')?.content;
    if (sha512 !== expected.sha512)
        throw new Error('SBOM root component SHA-512 does not match the archive.');
};

const isNewProperty = (property, properties) =>
    satisfiesAll(property, [
        (candidate) => isString(candidate?.name),
        (candidate) => isString(candidate.value),
        (candidate) => !properties.has(candidate.name),
    ]);

const collectRootProperties = (component) => {
    if (!Array.isArray(component.properties))
        throw new Error('SBOM root component is missing archive-binding properties.');
    const properties = new Map();
    for (const property of component.properties) {
        if (!isNewProperty(property, properties)) {
            throw new Error(
                'SBOM root component contains an invalid or duplicate property.',
            );
        }
        properties.set(property.name, property.value);
    }
    return properties;
};

const validateBindingProperties = (component, expected) => {
    const properties = collectRootProperties(component);
    for (const [propertyName, expectedValue] of [
        [archiveBindingProperties.archiveFilename, expected.tarball],
        [archiveBindingProperties.archiveSha512, expected.sha512],
        [archiveBindingProperties.commit, expected.commit],
    ]) {
        if (properties.get(propertyName) !== expectedValue) {
            throw new Error(
                `SBOM root component is missing archive binding '${propertyName}'.`,
            );
        }
    }
};

const validateReproducible = (sbom) => {
    if (sbom.serialNumber !== undefined || sbom.metadata.timestamp !== undefined) {
        throw new Error(
            'Reproducible SBOM must not contain a serial number or timestamp.',
        );
    }
};

const validateArchiveBinding = (sbom, component, expected) => {
    validateSafeFilename(expected.tarball, 'SBOM archive filename');
    validateCommit(expected.commit);
    if (!/^[0-9a-f]{128}$/u.test(expected.sha512)) {
        throw new Error('Expected archive SHA-512 must be lowercase hexadecimal.');
    }
    validateRootHashes(component, expected);
    validateBindingProperties(component, expected);
    validateReproducible(sbom);
};

export function validateSbom(sbom, expected, { requireArchiveBinding = true } = {}) {
    if (sbom?.bomFormat !== 'CycloneDX' || sbom?.specVersion !== '1.6') {
        throw new Error('SBOM must be CycloneDX JSON specification version 1.6.');
    }
    const component = sbom.metadata?.component;
    validateRootComponent(component, expected);
    validateDependencyReferences(sbom);
    if (requireArchiveBinding) validateArchiveBinding(sbom, component, expected);
}

export function bindSbomToArchive(sbom, binding) {
    validateSbom(sbom, binding, { requireArchiveBinding: false });
    const component = sbom.metadata.component;
    component.name = binding.name;
    delete component.group;
    component.version = binding.version;
    component.hashes = [
        ...(component.hashes ?? []).filter(({ alg }) => alg !== 'SHA-512'),
        { alg: 'SHA-512', content: binding.sha512 },
    ].sort(({ alg: left }, { alg: right }) => left.localeCompare(right));
    const bindingNames = new Set(Object.values(archiveBindingProperties));
    component.properties = [
        ...(component.properties ?? []).filter(({ name }) => !bindingNames.has(name)),
        { name: archiveBindingProperties.archiveFilename, value: binding.tarball },
        { name: archiveBindingProperties.archiveSha512, value: binding.sha512 },
        { name: archiveBindingProperties.commit, value: binding.commit },
    ].sort(({ name: left }, { name: right }) => left.localeCompare(right));
    delete sbom.serialNumber;
    delete sbom.metadata.timestamp;
    validateSbom(sbom, binding);
    return sbom;
}

const validatePackageEvidence = (packageEvidence, commit, outputDirectory) => {
    validateSafeFilename(packageEvidence.tarball, 'tarball filename');
    validateSafeFilename(packageEvidence.sbom, 'SBOM filename');
    const archivePath = path.join(outputDirectory, packageEvidence.tarball);
    assertFileHashes(archivePath, packageEvidence);
    const sbom = readJsonFile(
        path.join(outputDirectory, packageEvidence.sbom),
        `${packageEvidence.name} SBOM`,
    );
    validateSbom(sbom, {
        name: packageEvidence.name,
        version: packageEvidence.version,
        sha512: packageEvidence.sha512,
        tarball: packageEvidence.tarball,
        commit,
    });
};

export function validateReleaseEvidenceIndex(index, outputDirectory) {
    if (index?.schemaVersion !== 1 || typeof index.publicationEnabled !== 'boolean') {
        throw new Error(
            'Release evidence index must be schema 1 and declare publicationEnabled.',
        );
    }
    validateCommit(index.commit);
    if (!Array.isArray(index.packages) || index.packages.length === 0) {
        throw new Error('Release evidence index must contain packages.');
    }
    for (const packageEvidence of index.packages) {
        validatePackageEvidence(packageEvidence, index.commit, outputDirectory);
    }
}
