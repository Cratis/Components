// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, it } from 'vitest';
import {
    acceptedMessage,
    installedTypeScriptVersion,
    metadataWith,
    reviewedCascade,
    reviewedException,
    reviewedIssue,
    verifyWith,
    withCascade,
    withException,
    withIssue,
    withUpstream,
    type ExceptionMetadata,
} from './given/a_public_types_workspace';

/*
 * Runs the real verify-public-types.mjs against fixture metadata. Each rejection is a distinct review
 * rule, so the exact failure message is asserted: an exit code alone would also pass if an earlier,
 * unrelated rule rejected the fixture.
 */

const failureOutput = (message: string) => ({ exitCode: 1, stdout: '', stderr: `\nverify-public-types: ${message}\n` });

const accepted: [string, ExceptionMetadata][] = [
    ['reviewed metadata', metadataWith()],
    ['an issue matched by message patterns only', withIssue({ filePrefixes: undefined, ownedCascades: undefined })],
    ['an issue matched by file prefixes only', withIssue({ messagePatterns: undefined, ownedCascades: undefined })],
    ['an upstream package pinned without a via package', withUpstream({ via: undefined })],
    ['metadata without upstream issues or exceptions', metadataWith({ upstreamIssues: undefined, exceptions: undefined })],
];

const issue = (message: string) => `Exception 'reviewed-issue' ${message}`;

const rejected: [string, ExceptionMetadata, string][] = [
    [
        'metadata captured against another TypeScript version',
        metadataWith({ typeScriptVersions: ['5.9.3'] }),
        `Installed TypeScript is ${installedTypeScriptVersion}, but exceptions metadata was captured against 5.9.3. ` +
            'Regenerate and review the strict matrix before changing the pinned validation version.',
    ],
    ['an issue without an id', withIssue({ id: undefined }), "Exception metadata has a missing or duplicate issue id 'undefined'."],
    [
        'a duplicate issue id',
        metadataWith({ upstreamIssues: [reviewedIssue, reviewedIssue] }),
        "Exception metadata has a missing or duplicate issue id 'reviewed-issue'.",
    ],
    ['an issue without upstream packages', withIssue({ upstreamPackages: [] }), issue('must name at least one exact upstream package.')],
    ['an issue with no upstream package list', withIssue({ upstreamPackages: undefined }), issue('must name at least one exact upstream package.')],
    ['an unsupported resolution mode', withIssue({ resolutionModes: ['bundler', 'node16'] }), issue('has invalid resolutionModes metadata.')],
    ['an issue without resolution modes', withIssue({ resolutionModes: [] }), issue('has invalid resolutionModes metadata.')],
    ['a malformed diagnostic code', withIssue({ diagnosticCodes: ['2305'] }), issue('has invalid diagnosticCodes metadata.')],
    ['an issue without diagnostic codes', withIssue({ diagnosticCodes: [] }), issue('has invalid diagnosticCodes metadata.')],
    [
        'an issue with neither file prefixes nor message patterns',
        withIssue({ filePrefixes: [], messagePatterns: [], ownedCascades: undefined }),
        issue('must have a file prefix or message pattern.'),
    ],
    [
        'compiler-specific codes for an unpinned TypeScript version',
        withIssue({ diagnosticCodesByTypeScriptVersion: { '5.9.3': ['TS2305'] } }),
        issue('has invalid compiler-specific diagnostic codes.'),
    ],
    [
        'empty compiler-specific codes',
        withIssue({ diagnosticCodesByTypeScriptVersion: { [installedTypeScriptVersion]: [] } }),
        issue('has invalid compiler-specific diagnostic codes.'),
    ],
    [
        'a malformed compiler-specific code',
        withIssue({ diagnosticCodesByTypeScriptVersion: { [installedTypeScriptVersion]: ['TSX'] } }),
        issue('has invalid compiler-specific diagnostic codes.'),
    ],
    ['an owned cascade without a message pattern', withCascade({ messagePattern: undefined }), issue('has invalid owned-cascade metadata.')],
    ['an owned cascade pattern the issue does not list', withCascade({ messagePattern: 'other' }), issue('has invalid owned-cascade metadata.')],
    ['an owned cascade root prefix the issue does not list', withCascade({ rootCauseFilePrefix: '@other/' }), issue('has invalid owned-cascade metadata.')],
    ['an owned cascade without root-cause codes', withCascade({ rootCauseDiagnosticCodes: [] }), issue('has invalid owned-cascade metadata.')],
    ['an owned cascade root code the issue does not list', withCascade({ rootCauseDiagnosticCodes: ['TS2835'] }), issue('has invalid owned-cascade metadata.')],
    [
        'a duplicate owned cascade pattern',
        withIssue({ ownedCascades: [reviewedCascade, reviewedCascade] }),
        issue('has invalid owned-cascade metadata.'),
    ],
    ['an upstream package without a name', withUpstream({ name: undefined }), issue('must pin every upstream package exactly.')],
    ['an upstream version range', withUpstream({ version: '^1.2.3' }), issue('must pin every upstream package exactly.')],
    [
        'an upstream package that is not installed',
        withUpstream({ name: '@fixture/missing' }),
        "Exception metadata names '@fixture/missing', but it is not installed.",
    ],
    [
        'an upstream version that drifted from the installed one',
        withUpstream({ version: '1.2.4' }),
        issue('pins @fixture/upstream@1.2.4, but 1.2.3 is installed. Reproduce and review the exception before updating its metadata.'),
    ],
    ['a via package without a version', withUpstream({ via: '@fixture/via' }), issue("via must use an exact package@version value; got '@fixture/via'.")],
    ['a via version range', withUpstream({ via: '@fixture/via@^4.5.6' }), issue('must pin its via package exactly.')],
    ['a via package that is not installed', withUpstream({ via: '@fixture/gone@1.0.0' }), "Exception metadata names '@fixture/gone', but it is not installed."],
    [
        'a via version that drifted from the installed one',
        withUpstream({ via: '@fixture/via@4.5.7' }),
        issue('names @fixture/via@4.5.7 as its source, but 4.5.6 is installed.'),
    ],
    ['an exception for an unknown subpath', withException({ subpath: './Missing' }), "Exception metadata has an unknown or duplicate subpath './Missing'."],
    ['an exception for a stylesheet export', withException({ subpath: './styles.css' }), "Exception metadata has an unknown or duplicate subpath './styles.css'."],
    [
        'a duplicate subpath exception',
        metadataWith({ exceptions: [reviewedException, reviewedException] }),
        "Exception metadata has an unknown or duplicate subpath './Widget'.",
    ],
    [
        'an exception for an unsupported mode',
        withException({ resolutionModes: { node16: ['reviewed-issue'] } }),
        "Exception metadata for './Widget' has invalid mode 'node16'.",
    ],
    ['an exception mode without issues', withException({ resolutionModes: { bundler: [] } }), "Exception metadata for './Widget' has invalid mode 'bundler'."],
    [
        'an exception referencing an unknown issue',
        withException({ resolutionModes: { bundler: ['reviewed-issue', 'other-issue'] } }),
        "Exception metadata references unknown issue 'other-issue'.",
    ],
    [
        'an issue assigned to a mode it does not declare',
        withIssue({ resolutionModes: ['bundler'] }),
        issue("is assigned to undeclared mode 'nodenext' for './Widget'."),
    ],
    [
        'an issue no subpath uses',
        metadataWith({ upstreamIssues: [reviewedIssue, { ...reviewedIssue, id: 'unused-issue' }] }),
        'Exception metadata has unused upstream issue(s): unused-issue.',
    ],
    [
        'an issue breaking several rules, reporting the first rule it breaks',
        withIssue({ resolutionModes: [], diagnosticCodes: [] }),
        issue('has invalid resolutionModes metadata.'),
    ],
    [
        'an invalid issue and an unknown subpath, reporting the issue first',
        metadataWith({ upstreamIssues: [{ ...reviewedIssue, diagnosticCodes: [] }], exceptions: [{ ...reviewedException, subpath: './Missing' }] }),
        issue('has invalid diagnosticCodes metadata.'),
    ],
];

describe.concurrent('when validating exception metadata', () => {
    it.each(accepted)('should accept %s and go on to select subpaths', async (_, metadata) => {
        (await verifyWith(metadata)).should.deep.equal(failureOutput(acceptedMessage));
    });

    it.each(rejected)('should reject %s before packing', async (_, metadata, message) => {
        (await verifyWith(metadata)).should.deep.equal(failureOutput(message));
    });
});
