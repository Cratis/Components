// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { cssSpans } from './cssValueSyntax.js';
import { inlineStyleProperties, jsxAttributeValue, stringResultLeaves, unknownText } from './staticJsxStyle.js';

const colorProperties = new Set([
    'color', 'background', 'background-color', 'background-image',
    'border', 'border-color', 'border-image', 'border-image-source',
    'border-top', 'border-right', 'border-bottom', 'border-left',
    'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
    'border-block', 'border-block-start', 'border-block-end',
    'border-block-color', 'border-block-start-color', 'border-block-end-color',
    'border-inline', 'border-inline-start', 'border-inline-end',
    'border-inline-color', 'border-inline-start-color', 'border-inline-end-color',
    'outline', 'outline-color', 'box-shadow', 'text-shadow',
    'fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color',
    'accent-color', 'caret-color', 'column-rule', 'column-rule-color', 'scrollbar-color',
    'text-decoration', 'text-decoration-color', 'text-emphasis', 'text-emphasis-color',
    '-webkit-text-fill-color', '-webkit-text-stroke', '-webkit-text-stroke-color',
]);

const hexColor = /(?<![^\s([,])#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![^\s)\],])/i;
const colorFunctions = new Set(['rgb', 'rgba', 'hsl', 'hsla']);
const skippedFunctions = new Set(['url', 'var', ...colorFunctions]);
const number = String.raw`[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?`;
const channel = `${number}%?`;
const hue = `${number}(?:deg|grad|rad|turn)?`;

function numericArguments(first) {
    const commas = `${first}\\s*,\\s*${channel}\\s*,\\s*${channel}(?:\\s*,\\s*${channel})?`;
    const spaces = `${first}\\s+${channel}\\s+${channel}(?:\\s*/\\s*${channel})?`;
    return `\\(\\s*(?:${commas}|${spaces})\\s*\\)`;
}

const functionalColor = new RegExp(`^(?:rgba?${numericArguments(channel)}|hsla?${numericArguments(hue)})$`, 'i');

function hasFunctionalColor(text, { name, start, end, complete }) {
    return complete && colorFunctions.has(name) &&
        (start === 0 || /[\s([,]/.test(text[start - 1])) &&
        (end === text.length || /[\s)\],]/.test(text[end])) &&
        functionalColor.test(text.slice(start, end));
}

function hasLiteralColor(text) {
    const visible = [];
    let end = 0;
    for (const span of cssSpans(text, skippedFunctions)) {
        if (hasFunctionalColor(text, span)) {
            return true;
        }
        visible.push(text.slice(end, span.start), unknownText);
        end = span.end;
    }
    visible.push(text.slice(end));
    return hexColor.test(visible.join(''));
}

function* attributeColorLeaves(attribute) {
    const value = jsxAttributeValue(attribute);
    if (!value) {
        return;
    }
    if (attribute.name.name === 'className' || attribute.name.name === 'class') {
        yield* stringResultLeaves(value, true);
    } else if (attribute.name.name === 'style') {
        for (const property of inlineStyleProperties(value)) {
            const cssName = property.key.replace(/[A-Z]/g, character => `-${character.toLowerCase()}`);
            if (colorProperties.has(cssName)) {
                yield* stringResultLeaves(property.value);
            }
        }
    }
}

export const noLiteralJsxColor = {
    meta: {
        type: 'suggestion',
        docs: { description: 'Prefer semantic CSS tokens over hardcoded colors in JSX classes and inline styles.' },
        schema: [],
        messages: {
            useSemanticToken: 'Choose a semantic token for this color and use it in a CSS class (for example, color: var(--cratis-text-color)).',
        },
    },
    create(context) {
        return {
            JSXAttribute(attribute) {
                for (const { node, text } of attributeColorLeaves(attribute)) {
                    if (hasLiteralColor(text)) {
                        context.report({ node, messageId: 'useSemanticToken' });
                    }
                }
            },
        };
    },
};
