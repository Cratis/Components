// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { partDefinitions } from '../generate-parts.mjs';

export const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const expectedCanonicalPartStateNames = [
    'disabled',
    'loading',
    'selected',
    'open',
    'invalid',
    'readonly',
    'busy',
    'focused',
    'pressed',
];
export const canonicalPartStateNameSet = new Set(expectedCanonicalPartStateNames);

const ignoredEntries = new Set(['dist', 'node_modules', '.storybook', 'storybook-static']);
const literalNameGuards = [ts.isIdentifier, ts.isStringLiteral];

export const normalizePath = (file) => path.relative(sourceRoot, file).split(path.sep).join('/');
export const sorted = (values) => [...values].sort((left, right) => left.localeCompare(right));
export const sameValues = (left, right) =>
    left.length === right.length && left.every((value, index) => value === right[index]);
export const firstDuplicate = (values) =>
    values.find((value, index) => values.indexOf(value) !== index);
export const entryKey = (file, value) => `${file}\0${value}`;
export const ownValue = (object, key) => (Object.hasOwn(object, key) ? object[key] : undefined);
export const lineOf = (sourceFile, node) =>
    sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
export const hasLiteralName = (name, text) =>
    literalNameGuards.some((guard) => guard(name)) && name.text === text;

export const collectTsx = (directory, files = []) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (ignoredEntries.has(entry.name)) continue;
        const absolute = path.join(directory, entry.name);
        if (entry.isDirectory()) collectTsx(absolute, files);
        else if (entry.isFile() && entry.name.endsWith('.tsx')) files.push(absolute);
    }
    return files;
};

export const isTestFile = (relative) =>
    relative.split('/').some((segment) => segment.startsWith('for_')) ||
    /(?:^|\/)given\.tsx$/u.test(relative);
const isStoryFile = (relative) => relative.includes('.stories.');
export const isProductionFile = (relative) => !isTestFile(relative) && !isStoryFile(relative);

export const productionTsxFiles = () =>
    collectTsx(sourceRoot).filter((file) => isProductionFile(normalizePath(file)));

export const ownersBySource = () => {
    const owners = new Map();
    for (const [component, definition] of Object.entries(partDefinitions)) {
        for (const source of definition.sources ?? []) {
            const sourceOwners = owners.get(source) ?? [];
            sourceOwners.push(component);
            owners.set(source, sourceOwners);
        }
    }
    return owners;
};

/**
 * Lists the problems for allowlist entries that no source used.
 * @param {Map<string, object>} entries The allowlist entries keyed by identity.
 * @param {Set<string>} seen The identities that a source used.
 * @param {(entry: object) => string} describe Describes a stale entry.
 * @returns {string[]} One problem per stale entry.
 */
export const staleProblems = (entries, seen, describe) =>
    [...entries].filter(([key]) => !seen.has(key)).map(([, entry]) => describe(entry));

export const parseTsxSource = (fileName, text) =>
    ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

export function buildProgram(files) {
    const configPath = path.join(sourceRoot, 'tsconfig.json');
    const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
    if (configFile.error)
        throw new Error(
            ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'),
        );
    const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, sourceRoot);
    return ts.createProgram({ rootNames: files, options: parsed.options });
}
