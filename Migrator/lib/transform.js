// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import ts from 'typescript';
import {
    packageName as defaultPackageName,
    namespaceSubpaths,
    approvedRootSymbols,
    removedRootSymbols,
} from './namespaceMap.js';

/**
 * Rewrites static imports of the `@cratis/components` root barrel into subpath
 * namespace imports, using the TypeScript compiler API for exact, position-based text
 * edits rather than a full reprint — every untouched line of the file, including
 * comments and formatting, is left byte-identical.
 *
 * What it does:
 * - `import { Canvas } from '@cratis/components'` becomes
 *   `import * as Canvas from '@cratis/components/Canvas'`.
 * - `import type { Canvas } from '@cratis/components'` becomes
 *   `import type * as Canvas from '@cratis/components/Canvas'`; a per-specifier
 *   `type` modifier (`import { type Canvas } from ...`) is honored the same way.
 * - Aliases are preserved: `import { Canvas as C } from '@cratis/components'` becomes
 *   `import * as C from '@cratis/components/Canvas'`.
 * - A mixed import naming both an approved setup symbol and a namespace is split: the
 *   setup symbol stays imported from the root, each namespace becomes its own subpath
 *   import.
 * - An import naming several namespaces produces one subpath import per namespace, in
 *   their original left-to-right order.
 * - A named re-export follows the same rules: `export { Canvas } from '@cratis/components'`
 *   becomes `export * as Canvas from '@cratis/components/Canvas'`, with the same alias,
 *   type-only, mixed-setup-symbol, and multiple-namespace handling as the import case.
 * - Applying the codemod again is a no-op: it only ever matches an import or named
 *   re-export whose module specifier is exactly the configured package name, so an
 *   already-migrated subpath import or re-export is never revisited.
 *
 * What it deliberately refuses to guess, reporting a diagnostic instead of editing:
 * - A namespace import of the whole package (`import * as Components from '...'`) —
 *   which subpath each later `Components.X` access belongs to cannot be determined
 *   from the import alone.
 * - A default import (`import Components from '...'`) — the package has no default
 *   export.
 * - A side-effect-only import (`import '...'`) — there is no binding to infer a
 *   subpath from.
 * - A named import or named re-export of a symbol that is neither an approved setup
 *   symbol nor a known namespace — the whole statement is left untouched so a
 *   partial, silently incomplete migration is never produced.
 * - A known removed Components 3 renderer-compatibility export — it has no Components 4
 *   subpath, so the statement is left untouched with typed-parts guidance.
 * - A dynamic `import('...')` or CommonJS `require('...')` call anywhere in the file.
 * - A wildcard re-export of the whole package (`export * from '@cratis/components'`)
 *   or a namespace re-export of the whole package (`export * as X from
 *   '@cratis/components'`) — the same ambiguity as a whole-package namespace import:
 *   which subpath each later access belongs to cannot be determined from the
 *   re-export alone.
 *
 * @param {string} fileName - Used only to select the TypeScript/TSX/JS/JSX grammar.
 * @param {string} text - The source file's current contents.
 * @param {{ packageName?: string }} [options]
 * @returns {{ text: string, changed: boolean, diagnostics: Array<{ file: string, line: number, column: number, message: string }> }}
 */
export function transformSource(fileName, text, options = {}) {
    const packageName = options.packageName ?? defaultPackageName;
    if (!packageName) throw new Error('packageName requires a package name.');
    const sourceFile = ts.createSourceFile(
        fileName,
        text,
        ts.ScriptTarget.Latest,
        true,
        scriptKindFor(fileName),
    );
    const context = { fileName, packageName, sourceFile, diagnostics: [], edits: [] };

    collectEdits(context);

    const { diagnostics, edits } = context;
    if (edits.length === 0) {
        return { text, changed: false, diagnostics };
    }
    return { text: applyEdits(text, edits), changed: true, diagnostics };
}

function collectEdits(context) {
    const visit = (node) => {
        if (handleStatement(context, node)) return;
        if (ts.isCallExpression(node)) {
            checkCallExpression(context, node);
        }
        ts.forEachChild(node, visit);
    };
    visit(context.sourceFile);
}

// Handles the module statements this codemod inspects. Returns true when the node was
// one of them, so its children are not visited.
function handleStatement(context, node) {
    if (ts.isImportDeclaration(node)) handleImport(context, node);
    else if (ts.isExportDeclaration(node)) handleExport(context, node);
    else if (ts.isImportEqualsDeclaration(node)) handleImportEquals(context, node);
    else return false;
    return true;
}

function applyEdits(text, edits) {
    edits.sort((a, b) => a.start - b.start);
    let output = text;
    for (let i = edits.length - 1; i >= 0; i--) {
        const { start, end, replacement } = edits[i];
        output = output.slice(0, start) + replacement + output.slice(end);
    }
    return output;
}

function report({ sourceFile, fileName, diagnostics }, node, message) {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(
        node.getStart(sourceFile),
    );
    diagnostics.push({
        file: fileName,
        line: line + 1,
        column: character + 1,
        message,
    });
}

function isPackageLiteral(node, packageName) {
    if (!node) return false;
    return ts.isStringLiteral(node) && node.text === packageName;
}

function handleImport(context, node) {
    if (!isPackageLiteral(node.moduleSpecifier, context.packageName)) return;

    const { importClause } = node;
    const refusal = importRefusal(importClause, context.packageName);
    if (refusal) {
        report(context, node, refusal);
        return;
    }

    const declTypeOnly = importClause.isTypeOnly;
    const partition = partitionSpecifiers(context, {
        elements: importClause.namedBindings.elements,
        declTypeOnly,
        statement: 'import',
        describe: describeImportSpecifier,
    });
    rewriteStatement(context, node, { keyword: 'import', declTypeOnly, partition });
}

function importRefusal(importClause, packageName) {
    if (!importClause) {
        return `Side-effect-only import of '${packageName}' cannot be auto-migrated: there is no named binding to infer a subpath from. Import the specific subpath directly, or remove the import if it has no effect.`;
    }
    if (importClause.name) {
        return `Default import of '${packageName}' cannot be auto-migrated: the package has no default export. Replace it with the subpath import(s) it actually needs.`;
    }
    const bindings = importClause.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) {
        return `Namespace import of '${packageName}' cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the import alone. Replace it with the specific namespace subpath import(s) it needs.`;
    }
    return undefined;
}

function describeImportSpecifier(element) {
    const importedName = (element.propertyName ?? element.name).text;
    return { symbol: importedName, keptName: importedName, localName: element.name.text };
}

function handleExport(context, node) {
    if (!isPackageLiteral(node.moduleSpecifier, context.packageName)) return;

    if (!node.exportClause || !ts.isNamedExports(node.exportClause)) {
        // A bare `export * from '@cratis/components'` or a namespace re-export
        // (`export * as X from '@cratis/components'`) is exactly as ambiguous as a
        // whole-package namespace import: there is no way to know, from the
        // re-export alone, which subpath a later consumer's member access needs.
        report(
            context,
            node,
            `A wildcard 're-export … from ${JSON.stringify(context.packageName)}' cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the re-export alone. Replace it with explicit subpath re-export(s).`,
        );
        return;
    }

    const declTypeOnly = node.isTypeOnly;
    const partition = partitionSpecifiers(context, {
        elements: node.exportClause.elements,
        declTypeOnly,
        statement: 're-export',
        describe: describeExportSpecifier,
    });
    rewriteStatement(context, node, { keyword: 'export', declTypeOnly, partition });
}

// Quoted export names keep their quotes so the rewritten re-export stays valid.
function describeExportSpecifier(element, sourceFile) {
    const originalName = element.propertyName ?? element.name;
    return {
        symbol: originalName.text,
        keptName: sourceName(originalName, sourceFile),
        localName: sourceName(element.name, sourceFile),
    };
}

function sourceName(name, sourceFile) {
    return ts.isStringLiteral(name) ? name.getText(sourceFile) : name.text;
}

/**
 * Sorts the named specifiers of a root import or re-export into approved setup symbols
 * that stay at the root and namespaces that move to a subpath, reporting every symbol
 * that is neither.
 */
function partitionSpecifiers(context, { elements, declTypeOnly, statement, describe }) {
    const partition = { kept: [], namespaced: [], hasUnknown: false };
    for (const element of elements) {
        const specifier = describe(element, context.sourceFile);
        if (approvedRootSymbols.has(specifier.symbol)) {
            partition.kept.push({
                name: specifier.keptName,
                localName: specifier.localName,
                elementTypeOnly: element.isTypeOnly,
            });
        } else if (Object.hasOwn(namespaceSubpaths, specifier.symbol)) {
            partition.namespaced.push({
                localName: specifier.localName,
                subpath: namespaceSubpaths[specifier.symbol],
                typeOnly: declTypeOnly || element.isTypeOnly,
            });
        } else {
            partition.hasUnknown = true;
            report(context, element, unrecognizedSymbolMessage(specifier.symbol, statement, context.packageName));
        }
    }
    return partition;
}

function unrecognizedSymbolMessage(symbol, statement, packageName) {
    if (removedRootSymbols.has(symbol)) {
        return `'${symbol}' was a Components 3 PrimeReact compatibility export and has no Components 4 subpath. Leaving this ${statement} untouched — migrate renderer slots to typed Cratis parts and remove the compatibility export manually.`;
    }
    return `'${symbol}' is not a recognized '${packageName}' root export (neither an approved setup symbol nor a known namespace). Leaving this ${statement} untouched — add '${symbol}' to the migration map, or migrate it by hand.`;
}

function rewriteStatement(context, node, { keyword, declTypeOnly, partition }) {
    const { kept, namespaced, hasUnknown } = partition;
    // Never guess: an unrecognized specifier means the whole statement is left as-is,
    // even for the specifiers this codemod does recognize.
    if (hasUnknown) return;
    // Nothing to migrate — the statement already only names approved root symbols.
    if (namespaced.length === 0) return;

    const replacement = buildSubpathReplacementText({
        keyword,
        packageName: context.packageName,
        declTypeOnly,
        kept,
        namespaced,
        attributes: node.attributes ? ` ${node.attributes.getText(context.sourceFile)}` : '',
    });
    context.edits.push({
        start: node.getStart(context.sourceFile),
        end: node.getEnd(),
        replacement,
    });
}

function handleImportEquals(context, node) {
    if (!ts.isExternalModuleReference(node.moduleReference)) return;
    if (!isPackageLiteral(node.moduleReference.expression, context.packageName)) return;

    report(
        context,
        node,
        `Import-assignment of '${context.packageName}' ('import ${node.name.text} = require(...)') cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the import alone. Replace it with the specific namespace subpath import(s) it needs.`,
    );
}

function checkCallExpression(context, node) {
    const form = moduleLoadForm(node.expression);
    if (!form) return;
    const [arg] = node.arguments;
    if (!isPackageLiteral(arg, context.packageName)) return;

    report(
        context,
        node,
        `A ${form} of '${context.packageName}' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs.`,
    );
}

function moduleLoadForm(expression) {
    if (expression.kind === ts.SyntaxKind.ImportKeyword) return "dynamic 'import(...)'";
    if (isRequireIdentifier(expression)) return "CommonJS 'require(...)'";
    return undefined;
}

function isRequireIdentifier(expression) {
    return ts.isIdentifier(expression) && expression.text === 'require';
}

/**
 * Builds replacement source text for both the import and named-re-export cases, which
 * share an identical shape: an optional statement that keeps the approved root symbols
 * (`{ name, localName, elementTypeOnly }` entries), followed by one `* as localName from
 * '<package>/<subpath>'` statement per namespace (`{ localName, subpath, typeOnly }`
 * entries). `keyword` is `'import'` or `'export'`. `attributes` is the original import
 * attributes clause (`with { … }` or `assert { … }`) with a leading space, or empty; it is
 * repeated on every emitted statement.
 */
function buildSubpathReplacementText({ keyword, packageName, declTypeOnly, kept, namespaced, attributes }) {
    const lines = [];

    if (kept.length > 0) {
        const specifiers = kept
            .map(({ name, localName, elementTypeOnly }) => {
                const prefix = !declTypeOnly && elementTypeOnly ? 'type ' : '';
                const alias = localName === name ? '' : ` as ${localName}`;
                return `${prefix}${name}${alias}`;
            })
            .join(', ');
        lines.push(
            `${keyword} ${declTypeOnly ? 'type ' : ''}{ ${specifiers} } from '${packageName}'${attributes};`,
        );
    }

    for (const { localName, subpath, typeOnly } of namespaced) {
        lines.push(
            `${keyword} ${typeOnly ? 'type ' : ''}* as ${localName} from '${packageName}/${subpath}'${attributes};`,
        );
    }

    return lines.join('\n');
}

const scriptKinds = [
    ['.tsx', ts.ScriptKind.TSX],
    ['.jsx', ts.ScriptKind.JSX],
    ['.mts', ts.ScriptKind.TS],
    ['.cts', ts.ScriptKind.TS],
    ['.js', ts.ScriptKind.JS],
    ['.mjs', ts.ScriptKind.JS],
    ['.cjs', ts.ScriptKind.JS],
];

function scriptKindFor(fileName) {
    const match = scriptKinds.find(([extension]) => fileName.endsWith(extension));
    return match ? match[1] : ts.ScriptKind.TS;
}
