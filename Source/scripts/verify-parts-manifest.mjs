// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { checkInventory } from '../../scripts/lib/evidence-inventory.mjs';
import {
    generatedPartsSource,
    partDefinitions,
    resolvedPartStates,
    resolvedParts,
} from './generate-parts.mjs';
import { verifyPublicPtContracts, verifyTestSelectors } from './lib/parts-manifest-contracts.mjs';
import {
    compareComponentParts,
    compareComponentStates,
    validatePartStateDefinition,
    verifyDefinitions,
} from './lib/parts-manifest-definitions.mjs';
import { readProductionEmissions } from './lib/parts-manifest-emissions.mjs';
import { parseTsxSource, sourceRoot } from './lib/parts-manifest-shared.mjs';
import { isDataAttribute, stateValueProblem } from './lib/parts-manifest-state-values.mjs';

const generatedPath = path.join(sourceRoot, 'types', 'parts.ts');
const snapshotPath = path.join(sourceRoot, 'scripts/parts-inventory.json');

function verifyGeneratedFile() {
    const expected = generatedPartsSource();
    const actual = readFileSync(generatedPath, 'utf8');
    return actual === expected
        ? []
        : ['types/parts.ts is stale or was edited by hand. Run yarn generate-parts.'];
}

const stateAttributeFromFixture = (source) => {
    const sourceFile = parseTsxSource('fixture.tsx', source);
    let result;
    const visit = (node) => {
        if (isDataAttribute(node)) result = node;
        ts.forEachChild(node, visit);
    };
    visit(sourceFile);
    return { sourceFile, attribute: result };
};

const fixtureStateProblem = (source) => {
    const fixture = stateAttributeFromFixture(source);
    return stateValueProblem(fixture.attribute, fixture.sourceFile, 'fixture.tsx');
};

const reports = (problems, text) => problems.some((problem) => problem.includes(text));

const selfTestCases = [
    {
        failure: 'planted missing source part was not detected',
        passes: () =>
            reports(
                compareComponentParts('Widget', ['root'], new Set(['root', 'missing'])),
                "missing manifest part 'missing'",
            ),
    },
    {
        failure: 'planted orphaned manifest part was not detected',
        passes: () =>
            reports(
                compareComponentParts('Widget', ['root', 'orphaned'], new Set(['root'])),
                "orphaned part 'orphaned'",
            ),
    },
    {
        failure: 'matching part fixture did not pass',
        passes: () => compareComponentParts('Widget', ['root'], new Set(['root'])).length === 0,
    },
    {
        failure: 'planted unknown state declaration was not detected',
        passes: () =>
            reports(
                validatePartStateDefinition('Widget', ['root'], { root: ['unknown'] }),
                "unknown canonical state 'unknown'",
            ),
    },
    {
        failure: 'planted orphaned state declaration was not detected',
        passes: () =>
            reports(
                compareComponentStates(
                    'Widget',
                    { root: ['selected'] },
                    new Map([['root', new Set()]]),
                ),
                "orphaned canonical state 'selected'",
            ),
    },
];

const falseValuedStateFixtures = [
    "<div data-selected='false' />",
    '<div data-selected={false} />',
    '<div data-selected={selected} />',
    "<div data-selected={'false' || undefined} />",
];

const falseSafeStateFixtures = [
    '<div data-selected />',
    "<div data-selected='true' />",
    '<div data-selected={selected || undefined} />',
    '<div data-selected={selected ? true : undefined} />',
];

function runSelfTests() {
    return [
        ...selfTestCases.filter((testCase) => !testCase.passes()).map((testCase) => testCase.failure),
        ...falseValuedStateFixtures
            .filter((source) => !fixtureStateProblem(source))
            .map((source) => `planted false-valued state was not detected: ${source}`),
        ...falseSafeStateFixtures
            .filter((source) => fixtureStateProblem(source))
            .map((source) => `false-safe state fixture did not pass: ${source}`),
    ];
}

const componentNames = () => Object.keys(partDefinitions);

const componentStateIdentities = (component) =>
    Object.entries(resolvedPartStates(component)).flatMap(([part, states]) =>
        states.map((state) => `${component}.${part}.${state}`),
    );

const partsInventory = (ptDeclarations) => ({
    componentParts: componentNames().flatMap((component) =>
        resolvedParts(component).map((part) => `${component}.${part}`),
    ),
    componentStates: componentNames().flatMap(componentStateIdentities),
    ptDeclarations,
});

export function verifyPartsManifest() {
    const selfTestProblems = runSelfTests();
    if (selfTestProblems.length > 0)
        return selfTestProblems.map((problem) => `Self-test failed: ${problem}`);

    const {
        partEmissions,
        stateEmissions,
        problems: emissionProblems,
    } = readProductionEmissions();
    const { problems: definitionProblems, allParts } = verifyDefinitions(
        partEmissions,
        stateEmissions,
    );
    const publicPtContracts = verifyPublicPtContracts();
    const problems = [
        ...emissionProblems,
        ...definitionProblems,
        ...publicPtContracts.problems,
        ...verifyTestSelectors(allParts),
        ...verifyGeneratedFile(),
    ];
    if (problems.length === 0) {
        checkInventory(snapshotPath, partsInventory(publicPtContracts.declarations), 'yarn generate-inventories', process.argv.includes('--update'));
    }
    return problems;
}

function reportSelfTests() {
    const selfTestProblems = runSelfTests();
    if (selfTestProblems.length > 0) {
        for (const problem of selfTestProblems)
            console.error(`verify-parts-manifest: ${problem}`);
        process.exit(1);
    }
    console.log(
        'verify-parts-manifest self-tests passed (unknown, orphaned, and false-valued state fixtures).',
    );
}

function reportProblems(problems) {
    if (problems.length === 0) return;
    console.error(`verify-parts-manifest found ${problems.length} problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
}

const sumOver = (components, count) =>
    components.reduce((total, component) => total + count(component), 0);

const componentStateCount = (component) =>
    Object.values(resolvedPartStates(component)).reduce(
        (count, states) => count + states.length,
        0,
    );

function main() {
    const selfTestOnly = process.argv.includes('--self-test-only');
    reportSelfTests();
    if (selfTestOnly) return;

    reportProblems(verifyPartsManifest());
    const components = componentNames();
    const componentCount = components.length;
    const partCount = sumOver(components, (component) => resolvedParts(component).length);
    const stateCount = sumOver(components, componentStateCount);
    console.log(
        `Parts manifest verified: ${componentCount} components, ${partCount} component parts, and ${stateCount} component/part states (public pt declarations checked against scripts/parts-inventory.json).`,
    );
}

// Compare real paths so a symlinked entry path (for example /var -> /private/var) is still recognized.
const isMainModule = process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (isMainModule) main();
