// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

const functionTypes = new Set([
    'FunctionDeclaration',
    'FunctionExpression',
    'ArrowFunctionExpression',
]);

const isNode = (node) => Boolean(node) && typeof node.type === 'string';

// The values under every key except the parent link, with arrays flattened in order.
const childrenOf = (node) =>
    Object.keys(node)
        .filter((key) => key !== 'parent')
        .flatMap((key) => (Array.isArray(node[key]) ? node[key] : [node[key]]));

// Collect every `return` statement that belongs directly to `functionBody`, without
// descending into nested functions (their returns are not this function's returns) or into
// a return's own argument (which may itself contain a nested arrow).
const collectOwnReturns = (node, returns) => {
    if (!isNode(node) || functionTypes.has(node.type)) return;
    if (node.type === 'ReturnStatement') {
        returns.push(node);
        return;
    }
    for (const child of childrenOf(node)) collectOwnReturns(child, returns);
};

const keyNameOf = (key) => {
    if (!key) return undefined;
    if (key.type === 'Identifier') return key.name;
    if (key.type === 'Literal') return String(key.value);
    return undefined;
};

const transformerExports = new Map([
    [
        '@cratis/components/CommandDialog',
        new Set(['CommandDialog', 'StepperCommandDialog', 'CommandStepper']),
    ],
    ['@cratis/components/CommandStepper', new Set(['CommandStepper'])],
    ['@cratis/arc.react/commands', new Set(['CommandForm'])],
]);

const importBinding = (scope, name) => {
    for (let current = scope; current; current = current.upper) {
        const variable = current.set.get(name);
        if (variable)
            return variable.defs.find(definition => definition.type === 'ImportBinding')?.node;
    }
    return undefined;
};

const isOnBeforeExecuteAttribute = (attribute) =>
    attribute?.type === 'JSXAttribute' && attribute.name?.name === 'onBeforeExecute';

// The tag of the JSX element whose `onBeforeExecute` prop is exactly this function, if any.
const transformerTagOf = (node) => {
    const attribute = node.parent?.parent;
    if (node.parent?.type !== 'JSXExpressionContainer' || !isOnBeforeExecuteAttribute(attribute))
        return undefined;
    const opening = attribute.parent;
    return opening?.type === 'JSXOpeningElement' ? opening.name : undefined;
};

const isSimpleMemberTag = (tag) =>
    tag.object.type === 'JSXIdentifier' && tag.property.type === 'JSXIdentifier';

// The identifier a tag is bound through: `<Dialog>` or the namespace of `<Dialogs.Dialog>`.
const tagIdentifierOf = (tag) => {
    if (tag.type === 'JSXIdentifier') return tag;
    if (tag.type === 'JSXMemberExpression' && isSimpleMemberTag(tag)) return tag.object;
    return undefined;
};

const isTransformerTag = (tag, imported) =>
    tag.type === 'JSXIdentifier'
        ? imported.kind === 'named'
        : imported.kind === 'namespace' && imported.exports.has(tag.property.name);

const isNamedTransformerSpecifier = (specifier, exports) =>
    specifier.type === 'ImportSpecifier' &&
    specifier.importKind !== 'type' &&
    exports.has(keyNameOf(specifier.imported));

const transformerImportOf = (specifier, exports) => {
    if (specifier.type === 'ImportNamespaceSpecifier') return { kind: 'namespace', exports };
    if (isNamedTransformerSpecifier(specifier, exports)) return { kind: 'named' };
    return undefined;
};

// An expression-bodied arrow (`values => values`) always returns a value.
const hasExpressionBody = (node) =>
    node.type === 'ArrowFunctionExpression' && node.body.type !== 'BlockStatement';

// Require an `onBeforeExecute` callback to return the command values on every path. It is a
// transformer, not a side-effect hook. A runtime guard (`applyBeforeExecute`) prevents a
// missing return from executing with `undefined`: it falls back to the current object and logs
// a warning. In-place mutations may remain because the callback received that same object, but
// a replacement object is discarded and the callback still violates its contract. This lint
// backstop keeps JavaScript and loosely typed call sites from relying on that fallback. It flags
// a block-bodied callback that returns nothing, or a bare `return;`. It does not do full path
// analysis, so a callback that returns a value on some branches but can still fall through is
// not flagged.
export const onbeforeexecuteMustReturn = {
    meta: {
        type: 'problem',
        docs: {
            description:
                'Require an onBeforeExecute callback to return the command values; on a missing return the runtime falls back to the current object and warns, so replacement values are discarded.',
            recommended: true,
            url: 'https://github.com/Cratis/Components/blob/main/ESLint/README.md',
        },
        schema: [],
        messages: {
            missingReturn:
                'onBeforeExecute is a transformer and must return the command values. This callback can complete without returning, so the runtime falls back to the current object and logs a warning; any replacement value is discarded. Return the values (mutated or not).',
            emptyReturn:
                'onBeforeExecute must return the command values, not `return;`. The runtime falls back to the current object and logs a warning; any replacement value is discarded. Return the values (mutated or not).',
        },
    },
    create(context) {
        const imports = new Map();
        const isTransformer = (node) => {
            const tag = transformerTagOf(node);
            const identifier = tag && tagIdentifierOf(tag);
            if (!identifier) return false;
            const specifier = importBinding(context.sourceCode.getScope(node), identifier.name);
            const imported = imports.get(specifier);
            return Boolean(imported) && isTransformerTag(tag, imported);
        };
        const check = (node) => {
            if (!isTransformer(node) || hasExpressionBody(node)) return;

            const returns = [];
            collectOwnReturns(node.body, returns);

            const emptyReturn = returns.find((statement) => !statement.argument);
            if (emptyReturn) {
                context.report({ node: emptyReturn, messageId: 'emptyReturn' });
            } else if (returns.length === 0) {
                context.report({ node, messageId: 'missingReturn' });
            }
        };

        return {
            ImportDeclaration(node) {
                const exports = transformerExports.get(node.source.value);
                if (!exports || node.importKind === 'type') return;
                for (const specifier of node.specifiers) {
                    const imported = transformerImportOf(specifier, exports);
                    if (imported) imports.set(specifier, imported);
                }
            },
            ArrowFunctionExpression: check,
            FunctionExpression: check,
        };
    },
};

export default onbeforeexecuteMustReturn;
