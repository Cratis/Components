// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { dynamicTestSelectors, partDefinitions, resolvedPtKeys } from '../generate-parts.mjs';
import {
    buildProgram,
    collectTsx,
    entryKey,
    hasLiteralName,
    isProductionFile,
    isTestFile,
    lineOf,
    normalizePath,
    ownersBySource,
    parseTsxSource,
    productionTsxFiles,
    sameValues,
    sorted,
    sourceRoot,
    staleProblems,
} from './parts-manifest-shared.mjs';

const selectorPattern = /data-cratis-part\s*=\s*["']([^"']+)["']/gu;
const plainTextLiteralGuards = [
    ts.isStringLiteral,
    ts.isNoSubstitutionTemplateLiteral,
    ts.isRegularExpressionLiteral,
];

const declaresPt = (definition) => Boolean(definition.ptKeys || definition.aliasOf);

function configuredPtFileOwners() {
    const configured = new Map();
    for (const [component, definition] of Object.entries(partDefinitions)) {
        if (!declaresPt(definition)) continue;
        for (const file of definition.ptFiles ?? definition.sources ?? [])
            configured.set(file, component);
    }
    return configured;
}

const isScannedPtSource = (sourceFile) => {
    if (!sourceFile.fileName.startsWith(sourceRoot)) return false;
    if (!sourceFile.fileName.endsWith('.tsx')) return false;
    return isProductionFile(normalizePath(sourceFile.fileName));
};

const isOptionalPtSignature = (node) => {
    if (!ts.isPropertySignature(node) || !node.questionToken) return false;
    return hasLiteralName(node.name, 'pt');
};

const anonymousOwnerName = (scan) =>
    `anonymous-${scan.declarations.filter((identity) => identity.startsWith(`${scan.relative}#anonymous-`)).length + 1}`;

function ptKeyProblems(scan, node, line) {
    const expected = sorted(resolvedPtKeys(scan.owner));
    const type = scan.checker.getNonNullableType(scan.checker.getTypeAtLocation(node));
    const actual = sorted(scan.checker.getPropertiesOfType(type).map((symbol) => symbol.name));
    if (sameValues(actual, expected)) return [];
    return [
        `${scan.relative}:${line} ${scan.owner} pt keys differ: source=[${actual.join(', ')}], manifest=[${expected.join(', ')}].`,
    ];
}

function inspectPtDeclaration(scan, node) {
    const ownerName = node.parent.name?.getText(scan.sourceFile) ?? anonymousOwnerName(scan);
    scan.declarations.push(`${scan.relative}#${ownerName}`);
    scan.discoveredFiles.add(scan.relative);
    const line = lineOf(scan.sourceFile, node);
    if (scan.owner) scan.problems.push(...ptKeyProblems(scan, node, line));
    else scan.problems.push(`${scan.relative}:${line} declares public pt without a manifest owner.`);
}

function visitPtDeclarations(scan, node) {
    if (isOptionalPtSignature(node)) inspectPtDeclaration(scan, node);
    ts.forEachChild(node, (child) => visitPtDeclarations(scan, child));
}

function scanPtFile(scan, sourceFile) {
    const relative = normalizePath(sourceFile.fileName);
    const owner = scan.configuredPtFiles.get(relative) ?? scan.owners.get(relative)?.[0];
    visitPtDeclarations({ ...scan, sourceFile, relative, owner }, sourceFile);
}

function ptFileInventoryProblems(configuredPtFiles, discoveredFiles) {
    const expectedFiles = sorted(
        [...configuredPtFiles.keys()].filter((file) =>
            readFileSync(path.join(sourceRoot, file), 'utf8').includes('pt?:'),
        ),
    );
    const actualFiles = sorted(discoveredFiles);
    if (sameValues(actualFiles, expectedFiles)) return [];
    return [
        `Public pt file inventory differs: source=[${actualFiles.join(', ')}], manifest=[${expectedFiles.join(', ')}].`,
    ];
}

/**
 * Verifies that every public `pt` declaration matches the keys its manifest owner declares.
 * @returns {{ problems: string[], declarations: string[] }} The problems and every public pt declaration.
 */
export function verifyPublicPtContracts() {
    const program = buildProgram(productionTsxFiles());
    const scan = {
        checker: program.getTypeChecker(),
        owners: ownersBySource(),
        configuredPtFiles: configuredPtFileOwners(),
        discoveredFiles: new Set(),
        declarations: [],
        problems: [],
    };
    for (const sourceFile of program.getSourceFiles().filter(isScannedPtSource))
        scanPtFile(scan, sourceFile);
    scan.problems.push(...ptFileInventoryProblems(scan.configuredPtFiles, scan.discoveredFiles));
    return { problems: scan.problems, declarations: scan.declarations };
}

function inspectDynamicSelector(scan, text, node) {
    const key = entryKey(scan.relative, text);
    const allowlist = scan.dynamicMap.get(key);
    const line = lineOf(scan.sourceFile, node);
    if (!allowlist) {
        scan.problems.push(
            `${scan.relative}:${line} has unproven dynamic part selector '${text}'. Add an exact mapping to dynamicTestSelectors in generate-parts.mjs.`,
        );
        return;
    }
    scan.seenDynamic.add(key);
    for (const part of allowlist.parts.filter((candidate) => !scan.allParts.has(candidate)))
        scan.problems.push(`${scan.relative}:${line} dynamic selector maps unknown part '${part}'.`);
}

function inspectLiteralSelectors(scan, text, node) {
    for (const match of text.matchAll(selectorPattern)) {
        if (!scan.allParts.has(match[1]))
            scan.problems.push(
                `${scan.relative}:${lineOf(scan.sourceFile, node)} selector references unknown part '${match[1]}'.`,
            );
    }
}

function inspectSelectorText(scan, text, node) {
    if (!text.includes('data-cratis-part')) return;
    if (text.includes('${')) inspectDynamicSelector(scan, text, node);
    else inspectLiteralSelectors(scan, text, node);
}

function selectorText(node, sourceFile) {
    if (plainTextLiteralGuards.some((guard) => guard(node))) return node.text;
    if (ts.isTemplateExpression(node)) return node.getText(sourceFile).slice(1, -1);
    return undefined;
}

function visitSelectors(scan, node) {
    const text = selectorText(node, scan.sourceFile);
    if (text !== undefined) inspectSelectorText(scan, text, node);
    ts.forEachChild(node, (child) => visitSelectors(scan, child));
}

/**
 * Verifies that test selectors reference only declared parts.
 * @param {Set<string>} allParts Every declared part.
 * @returns {string[]} The problems found.
 */
export function verifyTestSelectors(allParts) {
    const scan = {
        allParts,
        dynamicMap: new Map(
            dynamicTestSelectors.map((entry) => [entryKey(entry.file, entry.expression), entry]),
        ),
        seenDynamic: new Set(),
        problems: [],
    };
    for (const file of collectTsx(sourceRoot)) {
        const relative = normalizePath(file);
        if (!isTestFile(relative)) continue;
        const sourceFile = parseTsxSource(file, readFileSync(file, 'utf8'));
        visitSelectors({ ...scan, relative, sourceFile }, sourceFile);
    }
    scan.problems.push(
        ...staleProblems(
            scan.dynamicMap,
            scan.seenDynamic,
            (entry) => `Stale dynamic test-selector mapping for ${entry.file}: '${entry.expression}'.`,
        ),
    );
    return scan.problems;
}
