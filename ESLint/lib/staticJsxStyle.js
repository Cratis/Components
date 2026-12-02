// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

const transparentExpressions = new Set([
    'ParenthesizedExpression', 'TSAsExpression', 'TSSatisfiesExpression',
    'TSNonNullExpression', 'TSTypeAssertion',
]);

// A hole is neither CSS whitespace nor a delimiter. Keep its position so adjacent
// quasis cannot form a token together or hide the context of a partial CSS value.
export const unknownText = '\u0000';

function unwrap(node) {
    while (transparentExpressions.has(node.type)) {
        node = node.expression;
    }
    return node;
}

export function jsxAttributeValue(attribute) {
    if (attribute.name.type !== 'JSXIdentifier' || !attribute.value) {
        return undefined;
    }
    return unwrap(attribute.value.type === 'JSXExpressionContainer' ? attribute.value.expression : attribute.value);
}

function fixedPropertyName(property) {
    if (property.type !== 'Property' || property.computed) {
        return undefined;
    }
    return property.key.type === 'Identifier' ? property.key.name : property.key.value;
}

export function* inlineStyleProperties(object) {
    if (object?.type !== 'ObjectExpression') {
        return;
    }
    for (const property of object.properties) {
        const key = fixedPropertyName(property);
        if (typeof key === 'string' && property.kind === 'init') {
            yield { key, value: unwrap(property.value) };
        }
    }
}

export function staticString(node, allowHoles = false) {
    if (node.type === 'Literal') {
        return typeof node.value === 'string' ? node.value : undefined;
    }
    if (node.type !== 'TemplateLiteral') {
        return undefined;
    }
    if (!allowHoles && node.expressions.length) {
        return undefined;
    }
    return node.quasis.map(part => part.value.cooked ?? unknownText).join(unknownText);
}

function isAndExpression(node) {
    return node.type === 'LogicalExpression' && node.operator === '&&';
}

export function* stringResultLeaves(expression, scanClass = false) {
    const node = unwrap(expression);
    if (node.type === 'ConditionalExpression') {
        yield* stringResultLeaves(node.consequent, scanClass);
        yield* stringResultLeaves(node.alternate, scanClass);
    } else if (scanClass && isAndExpression(node)) {
        yield* stringResultLeaves(node.right, scanClass);
    } else {
        const text = staticString(node, scanClass);
        if (text !== undefined) {
            yield { node, text };
        }
    }
}
