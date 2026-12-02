// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { jsxAttributeValue, staticString } from './staticJsxStyle.js';

const commonModule = '@cratis/components/Common';
const commonButtons = new Set(['Button', 'IconButton']);
const inactiveStates = new Set(['disabled', 'aria-disabled', 'loading']);
const contentProps = new Set(['children', 'label', 'icon']);
const presentationProps = new Set([
    'aria-label', 'aria-labelledby', 'aria-describedby', 'className', 'style', 'title',
    'tooltip', 'tooltipOptions', 'variant', 'tone', 'shape', 'size', 'severity',
    'link', 'text', 'outlined', 'rounded',
]);
const decorativeTags = new Set([
    'b', 'em', 'i', 'small', 'span', 'strong', 'svg', 'g', 'path', 'circle', 'rect', 'line', 'polygon', 'polyline', 'ellipse',
]);
const layoutTags = new Set([
    ...decorativeTags, 'article', 'aside', 'body', 'dd', 'div', 'dl', 'dt', 'fieldset', 'figcaption',
    'figure', 'footer', 'header', 'li', 'main', 'nav', 'ol', 'p', 'section', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul',
]);
const composedOrInteractiveProps = new Set([
    'as', 'aschild', 'children', 'component', 'contenteditable', 'dangerouslysetinnerhtml', 'draggable',
    'hidden', 'inert', 'is', 'pass-through', 'passthrough', 'popover', 'pt', 'ref', 'render', 'role', 'slot', 'tabindex', 'trigger',
]);
const plainContentTypes = new Set(['Literal', 'TemplateLiteral', 'JSXText', 'JSXEmptyExpression']);

function importBindingOf(scope, name) {
    for (let current = scope; current; current = current.upper) {
        const variable = current.set.get(name);
        if (variable) return variable.defs.find(definition => definition.type === 'ImportBinding')?.node;
    }
    return undefined;
}

function isValueImport(specifier) {
    return specifier.importKind !== 'type' && specifier.parent.importKind !== 'type';
}

function commonImportOf(scope, name) {
    const specifier = importBindingOf(scope, name);
    if (specifier?.parent.source.value === commonModule && isValueImport(specifier)) return specifier;
    return undefined;
}

function isNamedCommonButton({ name }, scope) {
    if (/^[a-z]/u.test(name)) return false;
    const imported = commonImportOf(scope, name)?.imported;
    return commonButtons.has(imported?.name ?? imported?.value);
}

function isCommonButton(tag, scope) {
    if (tag.type === 'JSXIdentifier') return isNamedCommonButton(tag, scope);
    if (tag.type !== 'JSXMemberExpression' || !commonButtons.has(tag.property.name)) return false;
    return commonImportOf(scope, tag.object.name)?.type === 'ImportNamespaceSpecifier';
}

function attributeName(attribute) {
    return attribute.type === 'JSXAttribute' && attribute.name.type === 'JSXIdentifier' ? attribute.name.name : undefined;
}

function isExplicitlyFalse(attribute, name) {
    const value = jsxAttributeValue(attribute);
    if (!value) return false;
    return (value.type === 'Literal' && value.value === false) ||
        (name === 'aria-disabled' && staticString(value) === 'false');
}

function isPassiveContainerAttribute(attribute) {
    const name = attributeName(attribute)?.toLowerCase();
    if (!name) return false;
    if (inactiveStates.has(name)) return isExplicitlyFalse(attribute, name);
    return !/^on/u.test(name) && !composedOrInteractiveProps.has(name);
}

function isPassiveElement({ name, attributes }, tags) {
    return tags.has(name.name) && attributes.every(isPassiveContainerAttribute);
}

function isPlainContent(node) {
    switch (node?.type) {
        case 'JSXExpressionContainer': return isPlainContent(node.expression);
        case 'JSXFragment': return node.children.every(isPlainContent);
        case 'JSXElement':
            return isPassiveElement(node.openingElement, decorativeTags) && node.children.every(isPlainContent);
        default: return plainContentTypes.has(node?.type);
    }
}

function isPresentationAttribute(attribute) {
    const name = attributeName(attribute);
    if (!name) return false;
    if (inactiveStates.has(name)) return isExplicitlyFalse(attribute, name);
    if (name === 'type') {
        const value = jsxAttributeValue(attribute);
        return !!value && staticString(value) === 'button';
    }
    if (contentProps.has(name)) return isPlainContent(jsxAttributeValue(attribute));
    // Unknown props may carry behavior, including pass-through and composition.
    return presentationProps.has(name);
}

function canSupplyBehavior(node) {
    if (node.type === 'JSXAttribute') return true;
    return node.type === 'JSXElement' && !isPassiveElement(node.openingElement, layoutTags);
}

function isStandalone(element) {
    for (let ancestor = element.parent; ancestor; ancestor = ancestor.parent) {
        if (canSupplyBehavior(ancestor)) return false;
    }
    return true;
}

function isNativeButton(tag) {
    return tag.type === 'JSXIdentifier' && tag.name === 'button';
}

function hasOnlyPresentationProps(attributes, native) {
    // Common buttons default to type="button"; native buttons may submit an enclosing form.
    return (!native || attributes.some(attribute => attributeName(attribute) === 'type')) &&
        attributes.every(isPresentationAttribute);
}

export const noInertButton = {
    meta: {
        type: 'suggestion',
        docs: { description: 'Report standalone buttons with no apparent action.' },
        schema: [],
        messages: {
            provideAction: 'This button has no apparent action. Connect it to a user action or remove the button.',
        },
    },
    create(context) {
        return {
            JSXOpeningElement(opening) {
                const { name, attributes } = opening;
                const native = isNativeButton(name);
                if (!native && !isCommonButton(name, context.sourceCode.getScope(opening))) return;
                if (!hasOnlyPresentationProps(attributes, native)) return;
                if (!opening.parent.children.every(isPlainContent) || !isStandalone(opening.parent)) return;
                context.report({ node: name, messageId: 'provideAction' });
            },
        };
    },
};
