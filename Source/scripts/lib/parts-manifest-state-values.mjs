// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import ts from 'typescript';
import { canonicalPartStateNameSet, lineOf } from './parts-manifest-shared.mjs';

const wrapperGuards = [
    ts.isParenthesizedExpression,
    ts.isAsExpression,
    ts.isTypeAssertionExpression,
    ts.isNonNullExpression,
    ts.isSatisfiesExpression,
];
const falseSafeTypeFlags = ts.TypeFlags.BooleanLike | ts.TypeFlags.Undefined | ts.TypeFlags.Never;

const isWrapperExpression = (expression) => wrapperGuards.some((guard) => guard(expression));

const unwrapExpression = (expression) => {
    let current = expression;
    while (isWrapperExpression(current)) current = current.expression;
    return current;
};

const isTrueStringLiteral = (expression) =>
    ts.isStringLiteral(expression) && expression.text === 'true';

const isUndefinedIdentifier = (expression) =>
    ts.isIdentifier(expression) && expression.text === 'undefined';

const isVoidNumber = (expression) =>
    ts.isVoidExpression(expression) &&
    expression.expression.kind === ts.SyntaxKind.NumericLiteral;

const isUndefinedExpression = (expression) => {
    const current = unwrapExpression(expression);
    return isUndefinedIdentifier(current) || isVoidNumber(current);
};

const isTrueExpression = (expression) => {
    const current = unwrapExpression(expression);
    return current.kind === ts.SyntaxKind.TrueKeyword || isTrueStringLiteral(current);
};

const isBooleanLikeType = (type) => {
    const types = type.isUnion() ? type.types : [type];
    return types.every((candidate) => (candidate.flags & falseSafeTypeFlags) !== 0);
};

const isUndefinedFallback = (expression) => {
    if (!ts.isBinaryExpression(expression)) return false;
    if (expression.operatorToken.kind !== ts.SyntaxKind.BarBarToken) return false;
    return isUndefinedExpression(expression.right);
};

const isFalseSafeFallback = (fallback, checker) => {
    const condition = unwrapExpression(fallback.left);
    if (ts.isStringLiteral(condition)) return condition.text === 'true';
    return !checker || isBooleanLikeType(checker.getTypeAtLocation(condition));
};

const isTrueOrUndefined = (first, second) =>
    isTrueExpression(first) && isUndefinedExpression(second);

const isNormalizedConditional = (conditional) =>
    isTrueOrUndefined(conditional.whenTrue, conditional.whenFalse) ||
    isTrueOrUndefined(conditional.whenFalse, conditional.whenTrue);

const isFalseSafeStateExpression = (expression, checker) => {
    const current = unwrapExpression(expression);
    if (isTrueExpression(current)) return true;
    if (isUndefinedFallback(current)) return isFalseSafeFallback(current, checker);
    return ts.isConditionalExpression(current) && isNormalizedConditional(current);
};

const isFalseSafeInitializer = (initializer, checker) => {
    if (!ts.isJsxExpression(initializer) || !initializer.expression) return false;
    return isFalseSafeStateExpression(initializer.expression, checker);
};

/**
 * Describes how a canonical state attribute can serialize a value other than `true`.
 * @param {ts.JsxAttribute} attribute The state attribute.
 * @param {ts.SourceFile} sourceFile The file that holds the attribute.
 * @param {string} relative The file path relative to the source root.
 * @param {ts.TypeChecker | undefined} checker The type checker, when one is available.
 * @returns {string | undefined} The problem, or undefined when the value is false-safe.
 */
export function stateValueProblem(attribute, sourceFile, relative, checker) {
    const initializer = attribute.initializer;
    if (!initializer) return undefined;
    const line = lineOf(sourceFile, attribute);
    const name = attribute.name.text;
    if (ts.isStringLiteral(initializer)) {
        if (initializer.text === 'true') return undefined;
        return `${relative}:${line} ${name}='${initializer.text}' can serialize a non-true state; use bare true or a condition normalized to undefined.`;
    }
    if (isFalseSafeInitializer(initializer, checker)) return undefined;
    return `${relative}:${line} ${name} can serialize false; use bare true or a condition normalized to undefined.`;
}

const jsxAttributeName = (attribute) =>
    ts.isJsxAttribute(attribute) ? attribute.name.text : undefined;

export const isPartAttribute = (attribute) =>
    jsxAttributeName(attribute) === 'data-cratis-part';

export const isDataAttribute = (attribute) => {
    const name = jsxAttributeName(attribute);
    return typeof name === 'string' && name.startsWith('data-');
};

export const stateName = (attribute) => attribute.name.text.slice(5);

export const isCanonicalStateAttribute = (attribute) =>
    isDataAttribute(attribute) && canonicalPartStateNameSet.has(stateName(attribute));
