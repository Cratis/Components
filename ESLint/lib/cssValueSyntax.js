// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// Recognize only enough syntax to skip quoted text, comments, and escaped
// characters, and to keep selected function arguments together. This is not a CSS parser.
const syntax = /(?<opaque>"(?:\\(?:[\s\S]|$)|[^"\\])*(?:"|$)|'(?:\\(?:[\s\S]|$)|[^'\\])*(?:'|$)|\/\*[\s\S]*?(?:\*\/|$)|\\[\s\S]?)|(?<open>(?:(?<![\w\u0080-\uffff-])(?<name>[\w\u0080-\uffff-]+))?\()|\)/g;

export function* cssSpans(text, functionNames) {
    let depth = 0;
    let current;
    for (const { 0: token, index, groups: { opaque, open, name } } of text.matchAll(syntax)) {
        const end = index + token.length;
        if (depth > 0) {
            if (open) {
                depth++;
            } else if (!opaque && --depth === 0) {
                yield { ...current, end, complete: true };
            }
        } else if (opaque) {
            yield { start: index, end };
        } else {
            const functionName = name?.toLowerCase();
            if (functionNames.has(functionName)) {
                current = { start: index, name: functionName };
                depth = 1;
            }
        }
    }
    if (depth > 0) {
        yield { ...current, end: text.length, complete: false };
    }
}