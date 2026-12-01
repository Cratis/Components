// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import ts from 'typescript';

const isRelative = (specifier) => specifier.startsWith('.');

/**
 * Finds which names a module re-exports through `export *` only as types, because every
 * `export *` path that reaches them passes an `export type *`. Star exports create no alias
 * symbols, so the alias chain of such a name does not show that its value was withheld.
 * @param {ts.TypeChecker} checker The type checker.
 * @param {ts.SourceFile} sourceFile The module to inspect.
 * @returns {Map<string, boolean>} Name to whether it is reachable only as a type.
 */
export const typeOnlyStarExports = (checker, sourceFile) => collect({ checker, visiting: new Set() }, sourceFile, false);

const isStarExport = (statement) => ts.isExportDeclaration(statement) && !statement.exportClause && Boolean(statement.moduleSpecifier);

const isRelativeSpecifier = (specifier) => ts.isStringLiteral(specifier) && isRelative(specifier.text);

const merge = (result, name, onlyAsType) => result.set(name, result.has(name) ? result.get(name) && onlyAsType : onlyAsType);

const declaredIn = (exported, target) => (exported.declarations ?? []).some((declaration) => declaration.getSourceFile() === target);

const markExports = (checker, moduleSymbol, reached, result) => {
    for (const exported of checker.getExportsOfModule(moduleSymbol)) {
        const name = exported.getName();
        // A name the target exports or declares itself shadows its own star exports.
        const ownExport = declaredIn(exported, reached.target);
        const fromDeeper = reached.deeper.has(name) && !ownExport;
        merge(result, name, fromDeeper ? reached.deeper.get(name) : reached.onlyAsType);
    }
};

const collectStarExport = (walk, statement, typeOnly, result) => {
    const { checker, visiting } = walk;
    const moduleSymbol = checker.getSymbolAtLocation(statement.moduleSpecifier);
    if (!moduleSymbol) return;
    const onlyAsType = typeOnly || statement.isTypeOnly;
    const target = moduleSymbol.declarations?.find(ts.isSourceFile);
    // A cycle adds no names that are not already reached another way.
    if (target && visiting.has(target)) return;
    const internal = target && isRelativeSpecifier(statement.moduleSpecifier);
    // Names from deeper star exports of an internal module carry their own path's marking.
    const deeper = internal ? collect(walk, target, onlyAsType) : new Map();
    markExports(checker, moduleSymbol, { target, deeper, onlyAsType }, result);
};

const collect = (walk, sourceFile, typeOnly) => {
    const result = new Map();
    if (walk.visiting.has(sourceFile)) return result;
    walk.visiting.add(sourceFile);
    for (const statement of sourceFile.statements) {
        if (isStarExport(statement)) collectStarExport(walk, statement, typeOnly, result);
    }
    walk.visiting.delete(sourceFile);
    return result;
};
