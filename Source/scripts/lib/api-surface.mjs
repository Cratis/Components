// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { typeOnlyStarExports } from './star-exports.mjs';

/**
 * The typed JavaScript subpaths a package publishes, with the declaration entry each resolves to.
 * @param {string} packageDir A directory containing package.json and its built declarations.
 * @returns {{ subpath: string, entry: string }[]} Sorted by subpath.
 */
export const typedSubpaths = (packageDir) => {
    const manifest = JSON.parse(readFileSync(path.join(packageDir, 'package.json'), 'utf8'));
    return Object.entries(manifest.exports ?? {})
        // Stylesheets and JSON files published as they are carry no declarations.
        .filter(([, target]) => !isPlainAsset(target))
        .map(([subpath, target]) => ({ subpath, entry: path.join(packageDir, typedEntryOf(subpath, target)) }))
        .sort((left, right) => ordinal(left.subpath, right.subpath));
};

const isPlainAsset = (target) => typeof target === 'string' && /\.(css|json)$/u.test(target);

const isObject = (value) => typeof value === 'object' && value !== null;

const hasTypedEntries = (target) => typeof target.types === 'string' && typeof target.import === 'string';

// The declaration entry of an export target with both `types` and `import`.
const typedEntryOf = (subpath, target) => {
    if (isObject(target) && hasTypedEntries(target)) return target.types;
    // A new export shape must not silently drop out of the snapshot.
    throw new Error(`The export '${subpath}' has a shape this check does not understand: ${JSON.stringify(target)}`);
};

// Ordinal comparison keeps the snapshot byte-identical across locales and ICU builds.
const ordinal = (left, right) => (left < right ? -1 : left > right ? 1 : 0);

const printer = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });

// A destructured parameter's binding names are an implementation detail of the component; its
// type already describes the contract. Print such parameters as `props` so adding a prop changes
// only the props type, not every component signature that destructures it.
const isBindingPattern = (name) => ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name);

const isDestructuredParameter = (node) => ts.isParameter(node) && isBindingPattern(node.name);

const withoutBindingNames = (context) => (root) => {
    const visit = (node) => {
        if (isDestructuredParameter(node)) {
            return ts.factory.updateParameterDeclaration(
                node, node.modifiers, node.dotDotDotToken, ts.factory.createIdentifier('props'),
                node.questionToken, node.type, node.initializer,
            );
        }
        return ts.visitEachChild(node, visit, context);
    };
    return ts.visitNode(root, visit);
};

// Declarations are printed from the declaration files, so the text is what consumers compile
// against. Whitespace is normalized so formatting-only emit changes do not show up as API changes.
const declarationText = (declaration) => {
    const result = ts.transform(declaration, [withoutBindingNames]);
    try {
        return printer.printNode(ts.EmitHint.Unspecified, result.transformed[0], declaration.getSourceFile())
            .replace(/\s+/gu, ' ')
            .trim();
    } finally {
        result.dispose();
    }
};

// The alias declarations an export passes through before reaching its declaration.
const aliasChain = (checker, exported) => {
    const chain = [];
    const seen = new Set();
    for (let symbol = exported; symbol && symbol.flags & ts.SymbolFlags.Alias && !seen.has(symbol);) {
        seen.add(symbol);
        chain.push(...(symbol.declarations ?? []));
        symbol = checker.getImmediateAliasedSymbol(symbol);
    }
    return chain;
};

const moduleSpecifierOf = (declaration) => {
    if (ts.isExportSpecifier(declaration)) return declaration.parent.parent.moduleSpecifier;
    if (ts.isImportSpecifier(declaration)) return declaration.parent.parent.parent.moduleSpecifier;
    if (ts.isImportClause(declaration)) return declaration.parent.moduleSpecifier;
    if (ts.isNamespaceImport(declaration)) return declaration.parent.parent.moduleSpecifier;
    if (ts.isNamespaceExport(declaration)) return declaration.parent.moduleSpecifier;
    return undefined;
};

const importedNameOf = (declaration) => {
    if (ts.isExportSpecifier(declaration) || ts.isImportSpecifier(declaration)) {
        return (declaration.propertyName ?? declaration.name).text;
    }
    return ts.isImportClause(declaration) ? 'default' : '*';
};

const stringLiteralText = (node) => (node && ts.isStringLiteral(node) ? node.text : undefined);

const isBareSpecifier = (text) => !text.startsWith('.') && !path.isAbsolute(text);

// The package specifier an alias declaration names, if it names one.
const packageSpecifierOf = (declaration) => {
    const text = stringLiteralText(moduleSpecifierOf(declaration));
    return text !== undefined && isBareSpecifier(text) ? text : undefined;
};

// The first alias in the chain that names a bare package specifier: `package#name` and its index.
const externalSource = (chain) => {
    for (const [index, declaration] of chain.entries()) {
        const specifier = packageSpecifierOf(declaration);
        if (specifier !== undefined) return { source: `${specifier}#${importedNameOf(declaration)}`, index };
    }
    return undefined;
};

const isTypeOnlyAlias = (declaration) => ts.isTypeOnlyImportOrExportDeclaration(declaration);

// The installed package whose files declare an export, for declarations reached without an alias,
// such as through `export *`.
const installedPackageOf = (packageRoot, declarations) => {
    const names = declarations.map((declaration) => {
        const file = path.resolve(declaration.getSourceFile().fileName);
        const relative = path.relative(packageRoot, file).split(path.sep);
        const inside = relative[0] !== '..' && !path.isAbsolute(relative.join(path.sep));
        if (inside && !relative.includes('node_modules')) return undefined;
        const segments = file.split(path.sep);
        const index = segments.lastIndexOf('node_modules');
        if (index < 0) throw new Error(`An export is declared outside the package and outside node_modules: ${file}`);
        const scoped = segments[index + 1]?.startsWith('@');
        return segments.slice(index + 1, index + (scoped ? 3 : 2)).join('/');
    });
    return names.every((name) => name !== undefined) ? names[0] : undefined;
};

const typeOnlyPrefix = (typeOnly) => (typeOnly ? 'type ' : '');

// A name this module does not export itself arrives through `export *`.
const arrivesThroughStar = (exported, sourceFile) =>
    !(exported.declarations ?? []).some((declaration) => declaration.getSourceFile() === sourceFile);

const isStarOnlyAsType = (exported, exportingModule) =>
    arrivesThroughStar(exported, exportingModule.sourceFile) && exportingModule.starTypeOnly.get(exported.getName()) === true;

// A re-export of another package is recorded by the package and name it comes from, judged only
// by this package's own aliases, so it reads the same whether or not that package resolves here
// and whatever that package does internally.
const packageReExportText = (external, chain, starOnlyAsType) => {
    const typeOnly = starOnlyAsType || chain.slice(0, external.index + 1).some(isTypeOnlyAlias);
    return `re-export of ${typeOnlyPrefix(typeOnly)}${external.source}`;
};

// The symbol an export resolves to, with its declarations; an export without any fails the check.
const resolvedTarget = (context, exported) => {
    const target = exported.flags & ts.SymbolFlags.Alias ? context.checker.getAliasedSymbol(exported) : exported;
    const declarations = target.declarations ?? [];
    if (declarations.length === 0) {
        throw new Error(`The export '${context.subpath}#${exported.getName()}' does not resolve to a declaration.`);
    }
    return { target, declarations };
};

const namespaceText = (context, moduleSymbol, moduleFile) => {
    const members = context.visiting.has(moduleFile)
        ? [['(cycle)', '']]
        : describeModule(context, moduleSymbol, moduleFile);
    return `namespace { ${members.map(([member, memberText]) => `${member}: ${memberText};`).join(' ')} }`;
};

const declarationsText = (context, { target, declarations }) => {
    const moduleFile = declarations.find(ts.isSourceFile);
    return moduleFile ? namespaceText(context, target, moduleFile) : declarations.map(declarationText).join(' | ');
};

// The text of an export that is not a re-export of another package through this package's aliases.
const resolvedExportText = (context, exported, typeOnly) => {
    const resolved = resolvedTarget(context, exported);
    const { target } = resolved;
    const installed = installedPackageOf(context.packageRoot, resolved.declarations);
    if (installed) return `re-export of ${typeOnlyPrefix(typeOnly)}${installed}#${target.getName()}`;
    const text = declarationsText(context, resolved);
    // Exporting a value with `export type` removes the value for consumers.
    return typeOnly && target.flags & ts.SymbolFlags.Value ? `(type-only) ${text}` : text;
};

const describeExport = (context, exported, exportingModule) => {
    const chain = aliasChain(context.checker, exported);
    const starOnlyAsType = isStarOnlyAsType(exported, exportingModule);
    const external = externalSource(chain);
    if (external) return packageReExportText(external, chain, starOnlyAsType);
    return resolvedExportText(context, exported, starOnlyAsType || chain.some(isTypeOnlyAlias));
};

// Each export of a module with the text that describes it, sorted by name. A namespace re-export
// of an internal module is described member by member, so a member's change shows up too.
// `context` holds the checker, the package root, the subpath and the modules being described.
const describeModule = (context, moduleSymbol, sourceFile) => {
    if (!moduleSymbol) return [];
    context.visiting.add(sourceFile);
    const exportingModule = { sourceFile, starTypeOnly: typeOnlyStarExports(context.checker, sourceFile) };
    const entries = context.checker.getExportsOfModule(moduleSymbol)
        .map((exported) => [exported.getName(), describeExport(context, exported, exportingModule)])
        .sort(([left], [right]) => ordinal(left, right));
    context.visiting.delete(sourceFile);
    return entries;
};

/**
 * Computes the exported API surface of every typed subpath: each export's name and the text of
 * the declarations it resolves to, with comments removed.
 * @param {string} packageDir A directory containing package.json and its built declarations.
 * @returns {Record<string, Record<string, string>>} Subpath to export name to declaration text, sorted.
 */
export const computeApiSurface = (packageDir) => {
    const subpaths = typedSubpaths(packageDir);
    const program = ts.createProgram(subpaths.map(({ entry }) => entry), {
        noEmit: true,
        skipLibCheck: true,
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        jsx: ts.JsxEmit.ReactJSX,
    });
    const checker = program.getTypeChecker();
    const packageRoot = path.resolve(packageDir);
    const surface = {};
    for (const { subpath, entry } of subpaths) {
        const sourceFile = program.getSourceFile(entry);
        if (!sourceFile) throw new Error(`The declaration entry for '${subpath}' was not found: ${entry}`);
        const moduleSymbol = checker.getSymbolAtLocation(sourceFile);
        const context = { checker, packageRoot, subpath, visiting: new Set() };
        surface[subpath] = Object.fromEntries(describeModule(context, moduleSymbol, sourceFile));
    }
    return surface;
};

/**
 * Compares two API surfaces.
 * @param {Record<string, Record<string, string>>} baseline The earlier surface.
 * @param {Record<string, Record<string, string>>} current The surface to compare.
 * @returns {{ removed: string[], changed: string[], added: string[] }} Qualified `subpath#export` names.
 */
export const compareApiSurfaces = (baseline, current) => {
    const differences = { removed: [], changed: [], added: [] };
    const subpaths = [...new Set([...Object.keys(baseline), ...Object.keys(current)])].sort(ordinal);
    for (const subpath of subpaths) compareSubpath(differences, subpath, [baseline[subpath], current[subpath]]);
    return differences;
};

// A subpath only one side has is reported once; a subpath both have is compared export by export.
const compareSubpath = (differences, subpath, [before, after]) => {
    if (!before) differences.added.push(`${subpath} (new subpath)`);
    else if (!after) differences.removed.push(`${subpath} (subpath removed)`);
    else compareExports(differences, subpath, [before, after]);
};

const qualified = (subpath, names) => names.map((name) => `${subpath}#${name}`);

const compareExports = (differences, subpath, [before, after]) => {
    const names = Object.keys(before);
    differences.removed.push(...qualified(subpath, names.filter((name) => !Object.hasOwn(after, name))));
    differences.changed.push(...qualified(subpath, names.filter((name) => Object.hasOwn(after, name) && before[name] !== after[name])));
    differences.added.push(...qualified(subpath, Object.keys(after).filter((name) => !Object.hasOwn(before, name))));
};

/**
 * Serializes a surface deterministically.
 * @param {Record<string, Record<string, string>>} surface The surface.
 * @returns {string} JSON with a trailing newline.
 */
export const serializeApiSurface = (surface) => `${JSON.stringify(surface, null, 2)}\n`;
