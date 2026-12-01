// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import ts from 'typescript';
import {
    dynamicPartExpressions,
    implicitPartStateAllowlist,
    partDefinitions,
    resolvedParts,
    splitPartStateAllowlist,
} from '../generate-parts.mjs';
import {
    buildProgram,
    canonicalPartStateNameSet,
    entryKey,
    hasLiteralName,
    lineOf,
    normalizePath,
    ownValue,
    ownersBySource,
    productionTsxFiles,
    sameValues,
    sorted,
    staleProblems,
} from './parts-manifest-shared.mjs';
import {
    isCanonicalStateAttribute,
    isPartAttribute,
    stateName,
    stateValueProblem,
} from './parts-manifest-state-values.mjs';

const missingInitializer = '<missing initializer>';

const dynamicProductionMap = new Map(
    dynamicPartExpressions.map((entry) => [entryKey(entry.file, entry.expression), entry]),
);
const splitStateMap = new Map(
    splitPartStateAllowlist.map((entry) => [entryKey(entry.file, entry.spread), entry]),
);

/**
 * Gets the set of states emitted for one part of one owning component, creating it when absent.
 * @param {Map<string, Map<string, Set<string>>>} stateEmissions The state emissions by component and part.
 * @param {string} owner The owning component.
 * @param {string} part The part.
 * @returns {Set<string>} The emitted states for the part.
 */
const getStateEmissions = (stateEmissions, owner, part) => {
    const ownerStates = stateEmissions.get(owner) ?? new Map();
    const states = ownerStates.get(part) ?? new Set();
    ownerStates.set(part, states);
    stateEmissions.set(owner, ownerStates);
    return states;
};

const addToSetMap = (map, key, value) => {
    const values = map.get(key) ?? new Set();
    values.add(value);
    map.set(key, values);
};

const isOpeningElement = (node) =>
    ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node);

const jsxExpressionOf = (initializer) =>
    initializer && ts.isJsxExpression(initializer) ? initializer.expression : undefined;

function recordPart(scan, part, node) {
    if (scan.fileOwners.length === 0) {
        scan.problems.push(
            `${scan.relative}:${lineOf(scan.sourceFile, node)} emits '${part}' but has no owning component in generate-parts.mjs.`,
        );
        return;
    }
    for (const owner of scan.fileOwners) addToSetMap(scan.partEmissions, owner, part);
}

function recordState(scan, part, state) {
    for (const owner of scan.fileOwners)
        getStateEmissions(scan.stateEmissions, owner, part).add(state);
}

function dynamicParts(scan, expression, node) {
    const key = entryKey(scan.relative, expression);
    const allowlist = dynamicProductionMap.get(key);
    if (!allowlist) {
        scan.problems.push(
            `${scan.relative}:${lineOf(scan.sourceFile, node)} has unproven dynamic data-cratis-part expression '${expression}'. Add an exact mapping to dynamicPartExpressions in generate-parts.mjs.`,
        );
        return [];
    }
    scan.seenDynamic.add(key);
    return allowlist.parts;
}

const literalOrDynamicExpressionParts = (scan, expression, node) =>
    ts.isStringLiteral(expression)
        ? [expression.text]
        : dynamicParts(scan, expression.getText(scan.sourceFile), node);

function attributeParts(scan, attribute) {
    const initializer = attribute.initializer;
    if (initializer && ts.isStringLiteral(initializer)) return [initializer.text];
    const expression = jsxExpressionOf(initializer);
    if (expression) return literalOrDynamicExpressionParts(scan, expression, attribute);
    return dynamicParts(scan, missingInitializer, attribute);
}

function recordAttributeParts(scan, partAttribute, stateAttributes) {
    for (const part of attributeParts(scan, partAttribute)) {
        recordPart(scan, part, partAttribute);
        for (const attribute of stateAttributes) recordState(scan, part, stateName(attribute));
    }
}

function recordSplitEntry(scan, splitEntry, stateAttributes, node) {
    scan.seenSplit.add(entryKey(splitEntry.file, splitEntry.spread));
    const actualStates = sorted(new Set(stateAttributes.map(stateName)));
    const expectedStates = sorted(splitEntry.states);
    if (!sameValues(actualStates, expectedStates)) {
        scan.problems.push(
            `${scan.relative}:${lineOf(scan.sourceFile, node)} split state allowlist for '${splitEntry.part}' differs: source=[${actualStates.join(', ')}], manifest=[${expectedStates.join(', ')}].`,
        );
    }
    recordPart(scan, splitEntry.part, node);
    for (const state of actualStates) recordState(scan, splitEntry.part, state);
}

function recordSplitStates(scan, node, stateAttributes) {
    const splitEntries = node.attributes.properties
        .filter(ts.isJsxSpreadAttribute)
        .map((attribute) => splitStateMap.get(entryKey(scan.relative, attribute.expression.getText(scan.sourceFile))))
        .filter(Boolean);
    if (splitEntries.length === 0) return;
    if (splitEntries.length > 1) {
        scan.problems.push(
            `${scan.relative}:${lineOf(scan.sourceFile, node)} matches more than one split part-state allowlist.`,
        );
        return;
    }
    recordSplitEntry(scan, splitEntries[0], stateAttributes, node);
}

function inspectOpeningElement(scan, node) {
    const attributes = node.attributes.properties;
    const partAttribute = attributes.find(isPartAttribute);
    const stateAttributes = attributes.filter(isCanonicalStateAttribute);
    for (const attribute of stateAttributes) {
        const problem = stateValueProblem(attribute, scan.sourceFile, scan.relative, scan.checker);
        if (problem) scan.problems.push(problem);
    }
    if (partAttribute) recordAttributeParts(scan, partAttribute, stateAttributes);
    else if (stateAttributes.length > 0) recordSplitStates(scan, node, stateAttributes);
}

function inspectPropertyAssignment(scan, node) {
    if (!hasLiteralName(node.name, 'data-cratis-part')) return;
    for (const part of literalOrDynamicExpressionParts(scan, node.initializer, node))
        recordPart(scan, part, node);
}

function visitEmissions(scan, node) {
    if (isOpeningElement(node)) inspectOpeningElement(scan, node);
    if (ts.isPropertyAssignment(node)) inspectPropertyAssignment(scan, node);
    ts.forEachChild(node, (child) => visitEmissions(scan, child));
}

function scanProductionFile(scan, program, file) {
    const relative = normalizePath(file);
    const sourceFile = program.getSourceFile(file);
    if (!sourceFile) {
        scan.problems.push(`${relative} could not be loaded into the TypeScript verifier program.`);
        return;
    }
    const fileOwners = scan.owners.get(relative) ?? [];
    visitEmissions({ ...scan, sourceFile, relative, fileOwners }, sourceFile);
}

function implicitMappingProblem(entry, owners) {
    const label = `${entry.component}.${entry.part}`;
    if (!ownValue(partDefinitions, entry.component))
        return `Implicit part-state mapping references unknown component '${entry.component}'.`;
    if (!resolvedParts(entry.component).includes(entry.part))
        return `Implicit part-state mapping references unknown part '${label}'.`;
    if (!(owners.get(entry.file) ?? []).includes(entry.component))
        return `Implicit part-state mapping for ${label} references unowned source ${entry.file}.`;
    return undefined;
}

function implicitEntryProblem(entry, owners, seen) {
    const key = entryKey(entry.component, entry.part);
    if (seen.has(key))
        return `Duplicate implicit part-state mapping for ${entry.component}.${entry.part}.`;
    seen.add(key);
    return implicitMappingProblem(entry, owners);
}

function recordImplicitEntryStates(scan, entry) {
    for (const state of entry.states) {
        if (canonicalPartStateNameSet.has(state))
            getStateEmissions(scan.stateEmissions, entry.component, entry.part).add(state);
        else
            scan.problems.push(
                `Implicit part-state mapping for ${entry.component}.${entry.part} declares unknown canonical state '${state}'.`,
            );
    }
}

function recordImplicitStates(scan) {
    const seen = new Set();
    for (const entry of implicitPartStateAllowlist) {
        const problem = implicitEntryProblem(entry, scan.owners, seen);
        if (problem) scan.problems.push(problem);
        else recordImplicitEntryStates(scan, entry);
    }
}

/**
 * Reads the parts and canonical states that production sources emit, by owning component.
 * @returns {{ partEmissions: Map<string, Set<string>>, stateEmissions: Map<string, Map<string, Set<string>>>, problems: string[] }}
 * The emissions and the problems found while reading them.
 */
export function readProductionEmissions() {
    const scan = {
        partEmissions: new Map(),
        stateEmissions: new Map(),
        problems: [],
        owners: ownersBySource(),
        seenDynamic: new Set(),
        seenSplit: new Set(),
    };
    const productionFiles = productionTsxFiles();
    const program = buildProgram(productionFiles);
    scan.checker = program.getTypeChecker();
    for (const file of productionFiles) scanProductionFile(scan, program, file);
    recordImplicitStates(scan);
    scan.problems.push(
        ...staleProblems(
            dynamicProductionMap,
            scan.seenDynamic,
            (entry) => `Stale dynamic production mapping for ${entry.file}: '${entry.expression}'.`,
        ),
        ...staleProblems(
            splitStateMap,
            scan.seenSplit,
            (entry) => `Stale split part-state allowlist for ${entry.file}: '${entry.spread}'.`,
        ),
    );
    const { partEmissions, stateEmissions, problems } = scan;
    return { partEmissions, stateEmissions, problems };
}
