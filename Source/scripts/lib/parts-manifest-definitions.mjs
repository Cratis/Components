// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import {
    canonicalPartStateNames,
    partDefinitions,
    partStateDefinitions,
    resolvedPartStates,
    resolvedParts,
} from '../generate-parts.mjs';
import {
    canonicalPartStateNameSet,
    expectedCanonicalPartStateNames,
    firstDuplicate,
    ownValue,
    ownersBySource,
    sameValues,
    sorted,
} from './parts-manifest-shared.mjs';

/**
 * Compares the parts a component declares with the parts its sources emit.
 * @param {string} component The component.
 * @param {string[]} manifestParts The declared parts.
 * @param {Set<string>} emittedParts The emitted parts.
 * @returns {string[]} The problems found.
 */
export function compareComponentParts(component, manifestParts, emittedParts) {
    const orphaned = manifestParts
        .filter((part) => !emittedParts.has(part))
        .map(
            (part) =>
                `${component} declares orphaned part '${part}' but neither it nor its alias target emits it.`,
        );
    const missing = [...emittedParts]
        .filter((part) => !manifestParts.includes(part))
        .map((part) => `${component} emits missing manifest part '${part}'.`);
    return [...orphaned, ...missing];
}

function partStateListProblems(label, states) {
    const duplicate = firstDuplicate(states);
    const duplicates = duplicate ? [`${label} repeats canonical state '${duplicate}'.`] : [];
    const unknown = states
        .filter((state) => !canonicalPartStateNameSet.has(state))
        .map((state) => `${label} declares unknown canonical state '${state}'.`);
    return [...duplicates, ...unknown];
}

/**
 * Validates the explicit part-state definition of a component that is not an alias.
 * @param {string} component The component.
 * @param {string[]} parts The declared parts.
 * @param {Record<string, string[]> | undefined} statesByPart The declared states by part.
 * @returns {string[]} The problems found.
 */
export function validatePartStateDefinition(component, parts, statesByPart) {
    if (!statesByPart) return [`${component} has no explicit part-state definition.`];
    const problems = [];
    const expectedParts = sorted(parts);
    const actualParts = sorted(Object.keys(statesByPart));
    if (!sameValues(actualParts, expectedParts)) {
        problems.push(
            `${component} state part inventory differs: states=[${actualParts.join(', ')}], parts=[${expectedParts.join(', ')}].`,
        );
    }
    for (const [part, states] of Object.entries(statesByPart))
        problems.push(...partStateListProblems(`${component}.${part}`, states));
    return problems;
}

function declaredStateProblems(label, declaredStates, emitted) {
    const orphaned = declaredStates
        .filter((state) => !emitted.has(state))
        .map(
            (state) =>
                `${label} declares orphaned canonical state '${state}' but neither it nor its alias target emits it.`,
        );
    const undeclared = [...emitted]
        .filter((state) => !declaredStates.includes(state))
        .map((state) => `${label} emits undeclared canonical state '${state}'.`);
    return [...orphaned, ...undeclared];
}

const unknownPartStateProblems = (component, manifestStates, emittedStates) =>
    [...emittedStates]
        .filter(([part]) => !Object.hasOwn(manifestStates, part))
        .flatMap(([part, emitted]) =>
            [...emitted].map(
                (state) =>
                    `${component}.${part} emits canonical state '${state}' for an unknown part.`,
            ),
        );

/**
 * Compares the canonical states a component declares with the states its sources emit.
 * @param {string} component The component.
 * @param {Record<string, string[]>} manifestStates The declared states by part.
 * @param {Map<string, Set<string>>} emittedStates The emitted states by part.
 * @returns {string[]} The problems found.
 */
export function compareComponentStates(component, manifestStates, emittedStates) {
    const declared = Object.entries(manifestStates).flatMap(([part, declaredStates]) =>
        declaredStateProblems(
            `${component}.${part}`,
            declaredStates,
            emittedStates.get(part) ?? new Set(),
        ),
    );
    return [...declared, ...unknownPartStateProblems(component, manifestStates, emittedStates)];
}

const resolvedEmissionSources = (component, seen = new Set()) => {
    const definition = ownValue(partDefinitions, component);
    if (!definition || seen.has(component)) return [];
    const own = definition.sources ?? [];
    if (!definition.aliasOf) return own;
    return [
        ...own,
        ...resolvedEmissionSources(definition.aliasOf, new Set(seen).add(component)),
    ];
};

const sourceEmissions = (component, emissions) => {
    const sourceFiles = resolvedEmissionSources(component);
    return Object.entries(partDefinitions)
        .filter(([, definition]) =>
            (definition.sources ?? []).some((file) => sourceFiles.includes(file)),
        )
        .map(([sourceComponent]) => emissions.get(sourceComponent))
        .filter(Boolean);
};

const mergeInto = (target, values) => {
    for (const value of values) target.add(value);
    return target;
};

const mergeStatesInto = (target, statesByPart) => {
    for (const [part, states] of statesByPart)
        target.set(part, mergeInto(target.get(part) ?? new Set(), states));
    return target;
};

const aggregatePartEmissions = (component, partEmissions) =>
    sourceEmissions(component, partEmissions).reduce(mergeInto, new Set());

const aggregateStateEmissions = (component, stateEmissions) =>
    sourceEmissions(component, stateEmissions).reduce(mergeStatesInto, new Map());

const canonicalNameProblems = () =>
    sameValues(canonicalPartStateNames, expectedCanonicalPartStateNames)
        ? []
        : [
              `Canonical part states must be exactly [${expectedCanonicalPartStateNames.join(', ')}], found [${canonicalPartStateNames.join(', ')}].`,
          ];

const duplicatePartProblems = (component, parts) => {
    const duplicate = firstDuplicate(parts);
    return duplicate ? [`${component} repeats manifest part '${duplicate}'.`] : [];
};

const unknownSourceProblems = (component, definition, owners) =>
    (definition.sources ?? [])
        .filter((source) => !owners.has(source))
        .map((source) => `${component} references unknown source ${source}.`);

function stateDefinitionProblems(component, definition, parts) {
    if (!definition.aliasOf)
        return validatePartStateDefinition(
            component,
            parts,
            ownValue(partStateDefinitions, component),
        );
    if (!Object.hasOwn(partStateDefinitions, component)) return [];
    return [`${component} is an alias and must inherit, not redeclare, part states.`];
}

function componentProblems(component, definition, parts, context) {
    return [
        ...duplicatePartProblems(component, parts),
        ...unknownSourceProblems(component, definition, context.owners),
        ...stateDefinitionProblems(component, definition, parts),
        ...compareComponentParts(
            component,
            parts,
            aggregatePartEmissions(component, context.partEmissions),
        ),
        ...compareComponentStates(
            component,
            resolvedPartStates(component),
            aggregateStateEmissions(component, context.stateEmissions),
        ),
    ];
}

const unknownStateDefinitionProblems = () =>
    Object.keys(partStateDefinitions)
        .filter((component) => !Object.hasOwn(partDefinitions, component))
        .map(
            (component) =>
                `Part-state definition references unknown component '${component}'.`,
        );

/**
 * Verifies every component definition against the emissions of its sources.
 * @param {Map<string, Set<string>>} partEmissions The emitted parts by component.
 * @param {Map<string, Map<string, Set<string>>>} stateEmissions The emitted states by component and part.
 * @returns {{ problems: string[], allParts: Set<string> }} The problems and every declared part.
 */
export function verifyDefinitions(partEmissions, stateEmissions) {
    const context = { owners: ownersBySource(), partEmissions, stateEmissions };
    const allParts = new Set();
    const problems = canonicalNameProblems();
    for (const [component, definition] of Object.entries(partDefinitions)) {
        const parts = resolvedParts(component);
        mergeInto(allParts, parts);
        problems.push(...componentProblems(component, definition, parts, context));
    }
    problems.push(...unknownStateDefinitionProblems());
    return { problems, allParts };
}
