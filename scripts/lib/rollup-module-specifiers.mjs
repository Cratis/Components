// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { existsSync, readdirSync } from 'fs';
import { dirname, join, resolve } from 'path';
import ts from 'typescript';

/**
 * Resolves an extensionless relative specifier to the emitted file Node's ESM loader needs:
 * `./Foo` becomes `./Foo.js`, or `./Foo/index.js` for a directory import.
 */
export function resolvedRelativeSpecifier(file, specifier) {
    if (!specifier.startsWith('.') || /\.[a-z0-9]+$/i.test(specifier)) return specifier;
    const target = resolve(dirname(file), specifier);
    if (existsSync(`${target}.js`)) return `${specifier}.js`;
    if (existsSync(join(target, 'index.js'))) return `${specifier}/index.js`;
    return specifier;
}

/** Whether an emitted file is a JavaScript module or a declaration file. */
const isEmittedModule = (name) => name.endsWith('.js') || name.endsWith('.d.ts');

/** Every emitted JavaScript module and declaration file under a directory. */
export function findEmittedModules(directory, found = []) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const file = join(directory, entry.name);
        if (entry.isDirectory()) findEmittedModules(file, found);
        else if (isEmittedModule(entry.name)) found.push(file);
    }
    return found;
}

/** The specifier of a static `import`/`export ... from` declaration. */
function declarationSpecifier(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return node.moduleSpecifier;
    return undefined;
}

/** Whether a node is a dynamic `import(...)` call. */
const isDynamicImport = (node) =>
    ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword;

/** The single argument of a dynamic `import(...)` call. */
function dynamicImportArgument(node) {
    if (!isDynamicImport(node) || node.arguments.length !== 1) return undefined;
    return node.arguments[0];
}

/** The literal of an `import('...')` type. */
function importTypeArgument(node) {
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) return node.argument.literal;
    return undefined;
}

const specifierCandidates = [declarationSpecifier, dynamicImportArgument, importTypeArgument];

/** The string-literal module specifier a node carries, if any. */
function moduleSpecifierOf(node) {
    for (const candidateOf of specifierCandidates) {
        const candidate = candidateOf(node);
        if (candidate && ts.isStringLiteralLike(candidate)) return candidate;
    }
    return undefined;
}

/** Returns module-specifier string literals without matching comments or runtime strings. */
export function moduleSpecifiers(sourceFile) {
    const specifiers = [];
    const visit = (node) => {
        const specifier = moduleSpecifierOf(node);
        if (specifier) specifiers.push(specifier);
        ts.forEachChild(node, visit);
    };
    visit(sourceFile);
    return specifiers;
}
