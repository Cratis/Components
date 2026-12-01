// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

const parseJson = (output) => {
    // Lifecycle scripts may print before npm's final, possibly pretty-printed JSON.
    for (const match of output.matchAll(/^[ \t]*(?:\[|\{)/gmu)) {
        try {
            return JSON.parse(output.slice(match.index));
        } catch {
            // Only skip non-JSON lifecycle output, never invalid package metadata.
        }
    }
    throw new Error('npm pack did not produce a parseable JSON result.');
};

const isNonEmptyString = (value) => typeof value === 'string' && value.length > 0;

// npm 12 keys results by package name; earlier versions return an array.
const extractPackages = (parsed) => {
    if (Array.isArray(parsed)) return parsed;
    return parsed && typeof parsed === 'object' ? Object.values(parsed) : [];
};

const packedMetadataChecks = [
    (packed, expectedName) => packed?.name === expectedName,
    (packed) => isNonEmptyString(packed.filename),
    (packed) => Array.isArray(packed.files),
    (packed) => packed.files.every((file) => isNonEmptyString(file?.path)),
];

export const parseNpmPackResult = (output, expectedName) => {
    const packages = extractPackages(parseJson(output));
    if (packages.length !== 1) {
        throw new Error(`npm pack must return exactly one package for '${expectedName}'.`);
    }

    const [packed] = packages;
    if (!packedMetadataChecks.every((check) => check(packed, expectedName))) {
        throw new Error(`npm pack returned invalid package metadata for '${expectedName}'.`);
    }
    return packed;
};
