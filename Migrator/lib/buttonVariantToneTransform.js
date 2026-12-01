// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import ts from 'typescript';
import { createFileChecker } from './fileBindings.js';
import { packageName as defaultPackageName } from './namespaceMap.js';

const TODO = 'TODO(cratis-codemod)';
const LEGACY_VARIANT_PROPS = ['link', 'text', 'outlined'];
const INERT_LITERAL_KINDS = new Set([
    ts.SyntaxKind.StringLiteral,
    ts.SyntaxKind.NumericLiteral,
    ts.SyntaxKind.NoSubstitutionTemplateLiteral,
    ts.SyntaxKind.TrueKeyword,
    ts.SyntaxKind.FalseKeyword,
    ts.SyntaxKind.NullKeyword,
]);
const RELEVANT_PROPS = new Set([
    ...LEGACY_VARIANT_PROPS,
    'rounded',
    'severity',
    'variant',
    'tone',
    'shape',
]);
const severityToTone = {
    secondary: 'neutral',
    info: 'accent',
    help: 'accent',
    success: 'positive',
    warn: 'caution',
    danger: 'critical',
    contrast: 'neutral',
};

const REVIEW_COMMENT = `/* ${TODO}: review unsupported Button appearance props. */`;
const SPREAD_REFUSAL =
    'Button appearance migration refused: a JSX spread can provide or override legacy/new appearance props. Expand the spread and review it manually.';
const DUPLICATE_REFUSAL =
    'Button appearance migration refused: duplicate appearance props depend on JSX evaluation order. Resolve the duplicate manually.';
const LITERAL_BOOLEANS = new Map([
    [ts.SyntaxKind.TrueKeyword, true],
    [ts.SyntaxKind.FalseKeyword, false],
    [ts.SyntaxKind.NullKeyword, false],
]);
const VARIANT_PRECEDENCE = [
    ['link', 'link'],
    ['text', 'ghost'],
    ['outlined', 'outline'],
];
const JAVASCRIPT_EXTENSIONS = ['.js', '.mjs', '.cjs'];

/**
 * Migrates deprecated Button JSX appearance props to variant/tone/shape.
 * Only Button bindings imported from the Components Common subpath are considered.
 *
 * @param {string} fileName
 * @param {string} text
 * @param {{ packageName?: string }} [options]
 */
export function transformButtonVariantTone(fileName, text, options = {}) {
    const packageName = options.packageName ?? defaultPackageName;
    const sourceFile = ts.createSourceFile(
        fileName,
        text,
        ts.ScriptTarget.Latest,
        true,
        scriptKindFor(fileName),
    );
    let checker;
    const symbolAt = (node) => (checker ??= createFileChecker(sourceFile)).getSymbolAtLocation(node);
    const isBuiltinUndefined = (node) => {
        const symbol = symbolAt(node);
        return checker.isUndefinedSymbol(symbol);
    };
    const buttons = collectButtonImports(sourceFile, packageName, symbolAt);
    const context = {
        fileName,
        sourceFile,
        symbolAt,
        isBuiltinUndefined,
        buttons,
        diagnostics: [],
        edits: [],
    };

    if (buttons.named.size || buttons.namespaces.size) visitJsx(context, sourceFile);
    return applyEdits(text, context.edits, context.diagnostics);
}

function collectButtonImports(sourceFile, packageName, symbolAt) {
    const buttons = { named: new Set(), namespaces: new Set() };
    for (const statement of sourceFile.statements) {
        if (isCommonValueImport(statement, packageName)) {
            addButtonBindings(buttons, statement.importClause.namedBindings, symbolAt);
        }
    }
    return buttons;
}

function isCommonValueImport(statement, packageName) {
    return ts.isImportDeclaration(statement) &&
        ts.isStringLiteral(statement.moduleSpecifier) &&
        statement.moduleSpecifier.text === `${packageName}/Common` &&
        Boolean(statement.importClause) &&
        !statement.importClause.isTypeOnly;
}

function addButtonBindings(buttons, bindings, symbolAt) {
    if (bindings && ts.isNamespaceImport(bindings)) {
        addSymbol(buttons.namespaces, symbolAt(bindings.name));
    } else if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements.filter(isButtonValueImport)) {
            addSymbol(buttons.named, symbolAt(element.name));
        }
    }
}

function isButtonValueImport(element) {
    return !ts.isTypeOnlyImportOrExportDeclaration(element) &&
        (element.propertyName ?? element.name).text === 'Button';
}

function addSymbol(symbols, symbol) {
    if (symbol) symbols.add(symbol);
}

function report(context, node, message) {
    const { sourceFile } = context;
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(
        node.getStart(sourceFile),
    );
    context.diagnostics.push({
        file: context.fileName,
        line: line + 1,
        column: character + 1,
        message,
    });
}

function canDrop(context, attributes) {
    const unsafe = attributes.find((attribute) => !isSafeToDrop(attribute, context.isBuiltinUndefined));
    if (!unsafe) return true;
    report(
        context,
        unsafe,
        `Button appearance migration requires manual review: removing '${unsafe.name.getText(context.sourceFile)}' could change runtime evaluation. The prop group was left unchanged.`,
    );
    return false;
}

function visitJsx(context, node) {
    if (isJsxOpening(node) && isImportedButtonTag(node.tagName, context.buttons, context.symbolAt)) {
        migrateOpeningElement(context, node);
    }
    ts.forEachChild(node, (child) => {
        visitJsx(context, child);
    });
}

function isJsxOpening(node) {
    return ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node);
}

function migrateOpeningElement(context, node) {
    const { attributes, spread, duplicate } = collectAppearanceAttributes(node, context.sourceFile);
    if (spread || duplicate) {
        refuseElement(context, node, spread, duplicate);
        return;
    }

    const plan = {
        replacements: new Map(),
        removals: new Set(),
        unsupportedNode: undefined,
        unsupportedMessages: [],
    };
    const variantUnset = planVariant(context, attributes, plan);
    planExplicitOrLegacy(context, plan, {
        explicit: attributes.get('shape'),
        legacy: attributes.get('rounded'),
        conflict: 'unknown explicit Button shape conflicts with rounded',
        migrateLegacy: planRounded,
    });
    const contrastNeedsSolid = planExplicitOrLegacy(context, plan, {
        explicit: attributes.get('tone'),
        legacy: attributes.get('severity'),
        conflict: 'unknown explicit Button tone conflicts with severity',
        migrateLegacy: planSeverity,
    });

    if (contrastNeedsSolid && variantUnset) addSolidVariant(plan, attributes.get('severity'));
    if (plan.unsupportedNode) reportUnsupported(context, node, plan);
    pushPlanEdits(context, plan);
}

function collectAppearanceAttributes(node, sourceFile) {
    const attributes = new Map();
    let spread;
    let duplicate;
    for (const attribute of node.attributes.properties) {
        if (ts.isJsxSpreadAttribute(attribute)) {
            spread ??= attribute;
            continue;
        }
        const name = attribute.name.getText(sourceFile);
        if (!RELEVANT_PROPS.has(name)) continue;
        if (attributes.has(name)) duplicate ??= attribute;
        attributes.set(name, attribute);
    }
    return { attributes, spread, duplicate };
}

function refuseElement(context, node, spread, duplicate) {
    const problem = spread ?? duplicate;
    report(context, problem, spread ? SPREAD_REFUSAL : DUPLICATE_REFUSAL);
    annotateExpression(context, node, problem);
}

function markUnsupported(plan, node, message) {
    plan.unsupportedNode ??= node;
    plan.unsupportedMessages.push(message);
}

/** Plans the variant group and reports whether the element is left without any variant. */
function planVariant(context, attributes, plan) {
    const variantAttr = attributes.get('variant');
    const legacyVariantAttrs = LEGACY_VARIANT_PROPS.map((name) => [
        name,
        attributes.get(name),
    ]).filter(([, attribute]) => attribute);

    if (variantAttr) {
        planExplicitVariant(context, plan, variantAttr, legacyVariantAttrs);
        return false;
    }
    if (legacyVariantAttrs.length === 0) return true;
    const { resolved, selectedVariant } = planLegacyVariant(context, plan, legacyVariantAttrs);
    return resolved && !selectedVariant;
}

function planExplicitVariant(context, plan, variantAttr, legacyVariantAttrs) {
    if (legacyVariantAttrs.length > 0 && staticString(variantAttr) === undefined) {
        markUnsupported(
            plan,
            variantAttr,
            'unknown explicit Button variant conflicts with legacy variant props',
        );
    } else if (canDrop(context, legacyVariantAttrs.map(([, attribute]) => attribute))) {
        for (const [, attribute] of legacyVariantAttrs) plan.removals.add(attribute);
    }
}

function planLegacyVariant(context, plan, legacyVariantAttrs) {
    const values = { link: false, text: false, outlined: false };
    for (const [name, attribute] of legacyVariantAttrs)
        values[name] = staticBoolean(attribute);
    const firstUnknown = legacyVariantAttrs.find(
        ([name]) => values[name] === undefined,
    );
    const selectedVariant = selectVariant(values);

    if (selectedVariant === undefined) {
        markUnsupported(plan, firstUnknown?.[1], 'dynamic Button text/link/outlined value');
        return { resolved: false, selectedVariant };
    }
    if (!canDrop(context, legacyVariantAttrs.map(([, attribute]) => attribute))) {
        return { resolved: false, selectedVariant };
    }
    plan.replacements.set(
        legacyVariantAttrs[0][1],
        `variant='${selectedVariant}'`,
    );
    for (const [, attribute] of legacyVariantAttrs.slice(1))
        plan.removals.add(attribute);
    return { resolved: true, selectedVariant };
}

function selectVariant(values) {
    for (const [name, variant] of VARIANT_PRECEDENCE) {
        if (values[name] === true) return variant;
        if (values[name] === undefined) return undefined;
    }
    return 'solid';
}

/**
 * Plans an explicit-prop/legacy-prop pair: an explicit static value wins and the legacy prop is
 * dropped; a legacy prop alone is migrated. Returns what the legacy migration returns.
 */
function planExplicitOrLegacy(context, plan, { explicit, legacy, conflict, migrateLegacy }) {
    if (!legacy) return false;
    if (!explicit) return migrateLegacy(plan, legacy);
    if (staticString(explicit) === undefined) {
        markUnsupported(plan, explicit, conflict);
    } else if (canDrop(context, [legacy])) {
        plan.removals.add(legacy);
    }
    return false;
}

function planRounded(plan, roundedAttr) {
    const rounded = staticBoolean(roundedAttr);
    if (rounded === undefined) markUnsupported(plan, roundedAttr, 'dynamic Button rounded value');
    else if (rounded) plan.replacements.set(roundedAttr, "shape='pill'");
    else plan.removals.add(roundedAttr);
    return false;
}

/** Maps a static severity to a tone and reports whether it was the contrast severity. */
function planSeverity(plan, severityAttr) {
    const severity = staticString(severityAttr);
    if (!isKnownSeverity(severity)) {
        markUnsupported(plan, severityAttr, 'dynamic or unknown Button severity value');
        return false;
    }
    plan.replacements.set(severityAttr, `tone='${severityToTone[severity]}'`);
    return severity === 'contrast';
}

function isKnownSeverity(severity) {
    return severity !== undefined && Object.hasOwn(severityToTone, severity);
}

function addSolidVariant(plan, severityAttr) {
    const severityReplacement = plan.replacements.get(severityAttr);
    plan.replacements.set(severityAttr, `${severityReplacement} variant='solid'`);
}

function reportUnsupported(context, node, plan) {
    report(
        context,
        plan.unsupportedNode,
        `Button appearance migration requires manual review: ${plan.unsupportedMessages.join(' and ')}. The uncertain prop group was left unchanged.`,
    );
    annotateExpression(context, node, plan.unsupportedNode);
}

function pushPlanEdits(context, plan) {
    for (const [attribute, replacement] of plan.replacements) {
        replaceNode(context, attribute, replacement);
    }
    for (const attribute of plan.removals) {
        if (!plan.replacements.has(attribute)) replaceNode(context, attribute, '');
    }
}

function replaceNode(context, node, replacement) {
    context.edits.push({
        start: node.getStart(context.sourceFile),
        end: node.getEnd(),
        replacement,
    });
}

function annotateExpression(context, opening, problem) {
    const { sourceFile } = context;
    if (opening.getText(sourceFile).includes(TODO)) return;
    const expression = problemExpression(problem);
    if (expression) {
        const start = expression.getStart(sourceFile);
        context.edits.push({ start, end: start, replacement: `${REVIEW_COMMENT} ` });
    } else if (ts.isJsxAttribute(problem)) {
        annotateAttributeValue(context, problem);
    }
}

function problemExpression(problem) {
    if (ts.isJsxSpreadAttribute(problem)) return problem.expression;
    return ts.isJsxAttribute(problem) ? jsxExpressionOf(problem) : undefined;
}

function annotateAttributeValue(context, attribute) {
    const { sourceFile } = context;
    const { initializer } = attribute;
    if (!initializer) {
        replaceNode(context, attribute, `${attribute.name.getText(sourceFile)}={${REVIEW_COMMENT} true}`);
    } else if (ts.isStringLiteral(initializer)) {
        replaceNode(context, initializer, `{${REVIEW_COMMENT} ${initializer.getText(sourceFile)}}`);
    }
}

function isImportedButtonTag(tag, buttons, symbolAt) {
    if (ts.isIdentifier(tag)) return buttons.named.has(symbolAt(tag));
    return (
        ts.isPropertyAccessExpression(tag) &&
        ts.isIdentifier(tag.expression) &&
        buttons.namespaces.has(symbolAt(tag.expression)) &&
        tag.name.text === 'Button'
    );
}

function isSafeToDrop(attribute, isBuiltinUndefined) {
    const { initializer } = attribute;
    if (!initializer || ts.isStringLiteral(initializer)) return true;
    const expression = attributeExpression(attribute);
    if (!expression) return false;
    return INERT_LITERAL_KINDS.has(expression.kind) ||
        isBuiltinUndefinedIdentifier(expression, isBuiltinUndefined);
}

function isBuiltinUndefinedIdentifier(expression, isBuiltinUndefined) {
    return ts.isIdentifier(expression) && expression.text === 'undefined' && isBuiltinUndefined(expression);
}

function staticBoolean(attribute) {
    const { initializer } = attribute;
    if (!initializer) return true;
    if (ts.isStringLiteral(initializer)) return initializer.text.length > 0;
    const expression = attributeExpression(attribute);
    return expression ? literalTruthiness(expression) : undefined;
}

function literalTruthiness(expression) {
    if (LITERAL_BOOLEANS.has(expression.kind)) return LITERAL_BOOLEANS.get(expression.kind);
    if (isStaticText(expression)) return expression.text.length > 0;
    if (ts.isNumericLiteral(expression)) return Number(expression.text) !== 0;
    return undefined;
}

function staticString(attribute) {
    const { initializer } = attribute;
    if (!initializer) return undefined;
    if (ts.isStringLiteral(initializer)) return initializer.text;
    const expression = attributeExpression(attribute);
    return expression && isStaticText(expression) ? expression.text : undefined;
}

function isStaticText(expression) {
    return ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression);
}

function attributeExpression(attribute) {
    const expression = jsxExpressionOf(attribute);
    return expression ? unwrap(expression) : undefined;
}

function jsxExpressionOf(attribute) {
    const { initializer } = attribute;
    return initializer && ts.isJsxExpression(initializer) ? initializer.expression : undefined;
}

function unwrap(node) {
    while (isTransparentWrapper(node)) node = node.expression;
    return node;
}

function isTransparentWrapper(node) {
    return ts.isParenthesizedExpression(node) ||
        ts.isAsExpression(node) ||
        ts.isTypeAssertionExpression(node);
}

function applyEdits(text, edits, diagnostics) {
    if (edits.length === 0) return { text, changed: false, diagnostics };
    edits.sort((a, b) => a.start - b.start || a.end - b.end);
    const unique = [];
    for (const edit of edits) {
        if (!isRedundantEdit(unique.at(-1), edit)) unique.push(edit);
    }
    let output = text;
    for (let index = unique.length - 1; index >= 0; index--) {
        const edit = unique[index];
        output = output.slice(0, edit.start) + edit.replacement + output.slice(edit.end);
    }
    return { text: output, changed: output !== text, diagnostics };
}

function isRedundantEdit(previous, edit) {
    if (!previous) return false;
    return edit.start < previous.end || isSameEdit(previous, edit);
}

function isSameEdit(previous, edit) {
    return edit.start === previous.start &&
        edit.end === previous.end &&
        edit.replacement === previous.replacement;
}

function scriptKindFor(fileName) {
    if (fileName.endsWith('.tsx')) return ts.ScriptKind.TSX;
    if (fileName.endsWith('.jsx')) return ts.ScriptKind.JSX;
    if (JAVASCRIPT_EXTENSIONS.some((extension) => fileName.endsWith(extension))) return ts.ScriptKind.JS;
    return ts.ScriptKind.TS;
}
