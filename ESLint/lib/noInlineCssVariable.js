// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { cssSpans } from './cssValueSyntax.js';
import { inlineStyleProperties, jsxAttributeValue, staticString } from './staticJsxStyle.js';

const referenceFunctions = new Set(['url', 'var']);
const variableReference = /^var\(\s*--[\w\u0080-\uffff-]+\s*[,)]/i;

function hasVariableReference(text) {
    for (const { name, start, end, complete } of cssSpans(text, referenceFunctions)) {
        if (name !== 'var' || !complete) {
            continue;
        }
        if (variableReference.test(text.slice(start, end))) {
            return true;
        }
    }
    return false;
}

export const noInlineCssVariable = {
    meta: {
        type: 'suggestion',
        docs: { description: 'Move static inline declarations that use CSS variables to a CSS class.' },
        schema: [],
        messages: {
            moveToClass: 'Move this static CSS variable declaration to a CSS class and apply the class in JSX.',
        },
    },
    create(context) {
        return {
            JSXAttribute(attribute) {
                if (attribute.name.name !== 'style') {
                    return;
                }
                for (const { value } of inlineStyleProperties(jsxAttributeValue(attribute))) {
                    const text = staticString(value);
                    if (text !== undefined && hasVariableReference(text)) {
                        context.report({ node: value, messageId: 'moveToClass' });
                    }
                }
            },
        };
    },
};
