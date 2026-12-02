// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { vendorControlMap } from './vendorControlMap.js';

const DEFAULTS = { source: 'primereact/dialog', mappedControls: false };

function getOriginalValue(specifier) {
    if (specifier.type === 'ImportSpecifier' && specifier.importKind !== 'type') return specifier.imported;
    if (specifier.type === 'ExportSpecifier' && specifier.exportKind !== 'type') return specifier.local;
}

function reportMappedSpecifiers(context, specifiers, source, controls) {
    for (const specifier of specifiers) {
        const original = getOriginalValue(specifier);
        const control = original?.name ?? original?.value;
        const replacement = controls.get(control);
        if (!replacement) continue;

        context.report({
            node: specifier,
            messageId: 'useMappedControl',
            data: { source, control, name: replacement.name, path: replacement.path },
        });
    }
}

function checkMappedControls(context, node, source) {
    if (node.importKind === 'type' || node.exportKind === 'type') return;

    const controls = vendorControlMap.get(source.value);
    if (!controls) return;

    if (node.type === 'ExportAllDeclaration') {
        // A namespace re-export does not identify which members are used.
        if (node.exported) return;
        const replacements = Array.from(controls.values(), ({ name, path }) => `'${name}' from '${path}'`);
        context.report({
            node: source,
            messageId: 'useMappedReExports',
            data: { source: source.value, replacements: replacements.join(', ') },
        });
        return;
    }

    reportMappedSpecifiers(context, node.specifiers, source.value, controls);
}

// Disallow importing PrimeReact's Dialog directly. Cratis Components wraps it with
// behavior (Arc command binding, overlay/focus fixes, theming) via CommandDialog and the
// Dialogs surface; reaching past those to `primereact/dialog` bypasses all of it. Covers
// `import` and re-`export … from` forms.
export const noPrimereactDialog = {
    meta: {
        type: 'suggestion',
        docs: {
            description: 'Disallow importing Dialog from primereact/dialog; use the Cratis Components dialog wrappers.',
            recommended: true,
            url: 'https://github.com/Cratis/Components/blob/main/ESLint/README.md',
        },
        schema: [{
            type: 'object',
            properties: {
                source: { type: 'string' },
                mappedControls: { type: 'boolean' },
            },
            additionalProperties: false,
        }],
        messages: {
            useWrapper: "Do not import from '{{source}}'. Use CommandDialog from '@cratis/components/CommandDialog', or Dialog from '@cratis/components/Dialogs'.",
            useMappedControl: "Do not use '{{control}}' from '{{source}}'. Use '{{name}}' from '{{path}}' instead.",
            useMappedReExports: "This re-export includes mapped controls from '{{source}}'. Re-export {{replacements}} instead.",
        },
    },
    create(context) {
        const options = { ...DEFAULTS, ...(context.options[0] ?? {}) };

        const check = node => {
            const source = node.source;
            if (!source || typeof source.value !== 'string') return;
            if (source.value === options.source) {
                context.report({ node: source, messageId: 'useWrapper', data: { source: options.source } });
                return;
            }

            if (options.mappedControls) checkMappedControls(context, node, source);
        };

        return {
            ImportDeclaration: check,
            ExportNamedDeclaration: check,
            ExportAllDeclaration: check,
        };
    },
};

export default noPrimereactDialog;
