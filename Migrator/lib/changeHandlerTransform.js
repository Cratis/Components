// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import ts from 'typescript';
import { createFileChecker } from './fileBindings.js';
import { packageName as defaultPackageName } from './namespaceMap.js';

const TODO = 'TODO(cratis-codemod)';
const affectedComponents = {
    CommandForm: {
        InputTextField: new Set(['target.value', 'currentTarget.value']),
        PasswordField: new Set(['target.value', 'currentTarget.value']),
        TextAreaField: new Set(['target.value', 'currentTarget.value']),
        ColorPickerField: new Set(['target.value', 'currentTarget.value']),
        CheckboxField: new Set(['target.checked', 'currentTarget.checked']),
        ToggleSwitchField: new Set(['target.checked', 'currentTarget.checked']),
        NumberField: new Set(['target.valueAsNumber', 'currentTarget.valueAsNumber']),
        SliderField: new Set(['target.valueAsNumber', 'currentTarget.valueAsNumber']),
        DropdownField: new Set(['value']),
        MultiSelectField: new Set(['value']),
    },
    Dropdown: {
        Dropdown: new Set(['value']),
    },
};

const valueFields = new Set(['value', 'checked', 'valueAsNumber']);
const eventTargets = new Set(['target', 'currentTarget']);
const changeHandlerProps = new Set(['onChange', 'onValueChange']);
const silentResults = new Set(['already-semantic', 'irrelevant']);
const javaScriptExtensions = ['.js', '.mjs', '.cjs'];
const irrelevant = { kind: 'irrelevant' };
const alreadySemantic = { kind: 'already-semantic' };
const unsupported = (reason) => ({ kind: 'unsupported', reason });
const commandFormOnChangeReason =
    "Components 4 field props do not accept onChange; move the handler to the enclosing CommandForm's onFieldChange(command, fieldName, oldValue, newValue, validationInfo?)";

/**
 * Rewrites structurally-proven legacy event-wrapper JSX callbacks to semantic values.
 *
 * @param {string} fileName
 * @param {string} text
 * @param {{ packageName?: string }} [options]
 */
export function transformChangeHandlers(fileName, text, options = {}) {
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
    const imports = collectImports(sourceFile, packageName, symbolAt);
    const context = {
        fileName,
        sourceFile,
        symbolAt,
        imports,
        isLegacyValueEvent: (type) => isLegacyValueEvent(type, imports, symbolAt),
        diagnostics: [],
        edits: [],
    };

    if (imports.named.size || imports.namespaces.size) visitJsx(context, sourceFile);
    return applyEdits(text, context.edits, context.diagnostics);
}

function collectImports(sourceFile, packageName, symbolAt) {
    const imports = {
        named: new Map(),
        namespaces: new Map(),
        legacyEventImports: new Set(),
        dropdownNamespaces: new Set(),
    };
    for (const statement of sourceFile.statements) {
        const group = importGroup(statement, packageName);
        if (group) addImportBindings(imports, statement.importClause, group, symbolAt);
    }
    return imports;
}

function addImportBindings(imports, importClause, group, symbolAt) {
    const bindings = importClause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) {
        addNamespaceImport(imports, importClause, group, symbolAt);
    } else if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) addNamedImport(imports, element, group, symbolAt);
    }
}

function importGroup(statement, packageName) {
    if (!isImportWithClause(statement)) return undefined;
    return groupForSpecifier(statement.moduleSpecifier.text, packageName);
}

function isImportWithClause(statement) {
    return ts.isImportDeclaration(statement) &&
        ts.isStringLiteral(statement.moduleSpecifier) &&
        Boolean(statement.importClause);
}

function addNamespaceImport(imports, importClause, group, symbolAt) {
    const symbol = symbolAt(importClause.namedBindings.name);
    if (!symbol) return;
    if (group === 'Dropdown') imports.dropdownNamespaces.add(symbol);
    if (!importClause.isTypeOnly) imports.namespaces.set(symbol, group);
}

function addNamedImport(imports, element, group, symbolAt) {
    const imported = (element.propertyName ?? element.name).text;
    const symbol = symbolAt(element.name);
    if (!symbol) return;
    if (group === 'Dropdown' && imported === 'DropdownChangeEvent') {
        imports.legacyEventImports.add(symbol);
    }
    if (isAffectedValueImport(element, group, imported)) {
        imports.named.set(symbol, { group, component: imported });
    }
}

function isAffectedValueImport(element, group, imported) {
    return !ts.isTypeOnlyImportOrExportDeclaration(element) &&
        Object.hasOwn(affectedComponents[group], imported);
}

function isLegacyValueEvent(type, imports, symbolAt) {
    if (!type || !ts.isTypeReferenceNode(type)) return false;
    const name = type.typeName;
    if (ts.isIdentifier(name)) return imports.legacyEventImports.has(symbolAt(name));
    return isDropdownNamespaceEvent(name, imports, symbolAt);
}

function isDropdownNamespaceEvent(name, imports, symbolAt) {
    return ts.isIdentifier(name.left) && name.right.text === 'DropdownChangeEvent' &&
        imports.dropdownNamespaces.has(symbolAt(name.left));
}

function report(context, node, component, reason) {
    const { sourceFile } = context;
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(
        node.getStart(sourceFile),
    );
    context.diagnostics.push({
        file: context.fileName,
        line: line + 1,
        column: character + 1,
        message: `${component} change-handler migration requires manual review: ${reason}. The callback was left unchanged.`,
    });
}

function visitJsx(context, node) {
    if (isJsxOpening(node)) {
        const target = resolveTarget(node.tagName, context.imports, context.symbolAt);
        if (target) migrateCallbacks(context, node, target);
    }
    ts.forEachChild(node, (child) => {
        visitJsx(context, child);
    });
}

function isJsxOpening(node) {
    return ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node);
}

function migrateCallbacks(context, opening, target) {
    const allowed = affectedComponents[target.group][target.component];
    for (const attribute of opening.attributes.properties) {
        const propName = changeHandlerPropName(attribute, context.sourceFile);
        if (!propName) continue;
        if (target.group === 'CommandForm' && propName === 'onChange') {
            report(context, attribute, target.component, commandFormOnChangeReason);
            continue;
        }
        migrateCallback(context, attribute, target.component, allowed);
    }
}

function changeHandlerPropName(attribute, sourceFile) {
    if (!ts.isJsxAttribute(attribute)) return undefined;
    const propName = attribute.name.getText(sourceFile);
    return changeHandlerProps.has(propName) ? propName : undefined;
}

function migrateCallback(context, attribute, component, allowed) {
    const callback = callbackOf(attribute);
    if (!callback) return;
    const result = analyzeCallback(callback, allowed, context.isLegacyValueEvent);
    if (silentResults.has(result.kind)) return;
    if (result.kind === 'rewrite') {
        rewriteCallback(context, result);
        return;
    }
    report(context, attribute, component, result.reason);
    if (result.kind === 'unsupported') annotate(context, attribute);
}

function callbackOf(attribute) {
    const expression = jsxExpressionOf(attribute);
    if (!expression) return undefined;
    const callback = unwrap(expression);
    return ts.isArrowFunction(callback) || ts.isFunctionExpression(callback) ? callback : undefined;
}

function jsxExpressionOf(attribute) {
    const { initializer } = attribute;
    if (!initializer || !ts.isJsxExpression(initializer)) return undefined;
    return initializer.expression;
}

function rewriteCallback(context, { parameter, argument, name }) {
    for (const node of [parameter, argument]) {
        context.edits.push({
            start: node.getStart(context.sourceFile),
            end: node.getEnd(),
            replacement: name,
        });
    }
}

function annotate(context, attribute) {
    const { sourceFile } = context;
    if (attribute.getText(sourceFile).includes(TODO)) return;
    const expression = attribute.initializer?.expression;
    if (!expression) return;
    context.edits.push({
        start: expression.getStart(sourceFile),
        end: expression.getStart(sourceFile),
        replacement: `/* ${TODO}: review ambiguous Components change handler. */ `,
    });
}

function groupForSpecifier(specifier, packageName) {
    if (
        specifier === `${packageName}/CommandForm` ||
        specifier === `${packageName}/CommandForm/fields`
    )
        return 'CommandForm';
    if (specifier === `${packageName}/Dropdown`) return 'Dropdown';
    return undefined;
}

function resolveTarget(tag, imports, symbolAt) {
    if (ts.isIdentifier(tag)) return imports.named.get(symbolAt(tag));
    if (!ts.isPropertyAccessExpression(tag) || !ts.isIdentifier(tag.expression))
        return undefined;
    const group = imports.namespaces.get(symbolAt(tag.expression));
    if (!group || !Object.hasOwn(affectedComponents[group], tag.name.text)) return undefined;
    return { group, component: tag.name.text };
}

function analyzeCallback(callback, allowed, isLegacyValueEvent) {
    if (callback.parameters.length !== 1) return analyzeParameterList(callback);

    const parameter = callback.parameters[0];
    if (parameter.dotDotDotToken || parameter.initializer) {
        return unsupported('rest/default callback parameters are not statically safe');
    }

    const binding = bindingAccess(parameter.name);
    if (!binding) {
        return unsupported('the destructured callback parameter is not a single event value field');
    }

    const call = singleCall(callback.body);
    if (!call || call.arguments.length !== 1) {
        return callbackUsesBinding(callback, binding)
            ? unsupported('the callback is not a single one-argument forwarding call')
            : irrelevant;
    }

    return analyzeForwardingCall({ callback, parameter, binding, call, allowed, isLegacyValueEvent });
}

function analyzeParameterList(callback) {
    return hasLegacyLookingAccess(callback, callback.parameters[0])
        ? unsupported('the callback has multiple parameters or an unsupported parameter shape')
        : irrelevant;
}

function analyzeForwardingCall({ callback, parameter, binding, call, allowed, isLegacyValueEvent }) {
    const argument = unwrap(call.arguments[0]);
    const access = accessFromArgument(argument, binding);
    if (isAmbiguousValue(access, allowed, () => isLegacyValueEvent(parameter.type))) {
        return {
            kind: 'ambiguous-value',
            reason: 'the value property may belong to the selected value rather than a legacy DropdownChangeEvent',
        };
    }

    const references = bindingReferences(callback, binding);
    if (isAllowedAccess(access, allowed) && references === 1) {
        const name = containsIdentifier(call.expression, 'value') ? 'nextValue' : 'value';
        return { kind: 'rewrite', parameter, argument: call.arguments[0], name };
    }

    if (usesEvent(access, references, () => hasLegacyLookingAccess(callback, parameter))) {
        return analyzeEventUse({ binding, references, argument, access, allowed });
    }

    return irrelevant;
}

function usesEvent(access, references, hasLegacyAccess) {
    return Boolean(access) || references > 0 || hasLegacyAccess();
}

function isAmbiguousValue(access, allowed, isLegacyParameter) {
    return access === 'value' && allowed.has(access) && !isLegacyParameter();
}

function isAllowedAccess(access, allowed) {
    return Boolean(access) && allowed.has(access);
}

function analyzeEventUse({ binding, references, argument, access, allowed }) {
    if (forwardsBindingDirectly(binding, references, argument)) {
        return /^(e|event|evt|changeEvent)$/iu.test(binding.localName)
            ? unsupported('the callback forwards an event-looking parameter without proving its semantic value')
            : alreadySemantic;
    }
    return unsupported(
        access && !allowed.has(access)
            ? `it reads '${access}', which is not the legacy payload shape for this component`
            : 'the event parameter is used more than once or the callback depends on native-event details',
    );
}

function forwardsBindingDirectly(binding, references, argument) {
    return binding.kind === 'identifier' &&
        references === 1 &&
        ts.isIdentifier(argument) &&
        argument.text === binding.localName;
}

function bindingAccess(name) {
    if (ts.isIdentifier(name)) return { kind: 'identifier', localName: name.text };
    const element = singlePlainBindingElement(name);
    if (!element) return undefined;
    const first = (element.propertyName ?? element.name).getText();
    if (ts.isIdentifier(element.name) && valueFields.has(first)) {
        return { kind: 'destructured', access: first, localName: element.name.text };
    }
    return eventTargets.has(first) ? nestedTargetAccess(first, element.name) : undefined;
}

function nestedTargetAccess(target, name) {
    const nested = singlePlainBindingElement(name);
    if (!nested || !ts.isIdentifier(nested.name)) return undefined;
    const property = (nested.propertyName ?? nested.name).getText();
    if (!valueFields.has(property)) return undefined;
    return {
        kind: 'destructured',
        access: `${target}.${property}`,
        localName: nested.name.text,
    };
}

function singlePlainBindingElement(name) {
    if (!ts.isObjectBindingPattern(name) || name.elements.length !== 1) return undefined;
    const element = name.elements[0];
    return element.dotDotDotToken || element.initializer ? undefined : element;
}

function singleCall(body) {
    const expression = ts.isBlock(body) ? singleStatementExpression(body) : body;
    if (!expression) return undefined;
    const call = unwrap(expression);
    return ts.isCallExpression(call) ? call : undefined;
}

function singleStatementExpression(block) {
    if (block.statements.length !== 1) return undefined;
    const statement = block.statements[0];
    const forwards = ts.isExpressionStatement(statement) || ts.isReturnStatement(statement);
    return forwards ? statement.expression : undefined;
}

function accessFromArgument(argument, binding) {
    if (binding.kind === 'destructured') {
        return ts.isIdentifier(argument) && argument.text === binding.localName
            ? binding.access
            : undefined;
    }
    const parts = [];
    let current = argument;
    while (ts.isPropertyAccessExpression(current)) {
        parts.unshift(current.name.text);
        current = unwrap(current.expression);
    }
    return ts.isIdentifier(current) && current.text === binding.localName
        ? parts.join('.')
        : undefined;
}

function bindingReferences(callback, binding) {
    let count = 0;
    const visit = (node) => {
        if (node === callback.parameters[0]) return;
        if (ts.isIdentifier(node) && node.text === binding.localName) count += 1;
        ts.forEachChild(node, visit);
    };
    ts.forEachChild(callback.body, visit);
    return count;
}

function callbackUsesBinding(callback, binding) {
    return bindingReferences(callback, binding) > 0;
}

function hasLegacyLookingAccess(callback, parameter) {
    if (!parameter || !ts.isIdentifier(parameter.name)) return false;
    const root = parameter.name.text;
    let found = false;
    const visit = (node) => {
        if (ts.isPropertyAccessExpression(node)) {
            let current = node;
            while (ts.isPropertyAccessExpression(current))
                current = unwrap(current.expression);
            if (ts.isIdentifier(current) && current.text === root) found = true;
        }
        if (!found) ts.forEachChild(node, visit);
    };
    ts.forEachChild(callback.body, visit);
    return found;
}

function containsIdentifier(node, name) {
    let found = false;
    const visit = (child) => {
        if (ts.isIdentifier(child) && child.text === name) found = true;
        if (!found) ts.forEachChild(child, visit);
    };
    visit(node);
    return found;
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
    let output = text;
    for (let index = edits.length - 1; index >= 0; index--) {
        const edit = edits[index];
        output = output.slice(0, edit.start) + edit.replacement + output.slice(edit.end);
    }
    return { text: output, changed: output !== text, diagnostics };
}

function scriptKindFor(fileName) {
    if (fileName.endsWith('.tsx')) return ts.ScriptKind.TSX;
    if (fileName.endsWith('.jsx')) return ts.ScriptKind.JSX;
    if (javaScriptExtensions.some((extension) => fileName.endsWith(extension))) return ts.ScriptKind.JS;
    return ts.ScriptKind.TS;
}
