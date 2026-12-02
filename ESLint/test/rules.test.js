// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { RuleTester } from 'eslint';
import { afterAll, describe, expect, it } from 'vitest';
import tsParser from '@typescript-eslint/parser';
import componentsPlugin, { noLiteralJsxColor, noInlineCssVariable, noInertButton } from '../index.js';
import { noPrimereactDialog } from '../lib/noPrimereactDialog.js';
import { noRootBarrelImport } from '../lib/noRootBarrelImport.js';
import {
    approvedRootSymbols as eslintApprovedRootSymbols,
    namespaceSubpaths as eslintNamespaceSubpaths,
    removedRootSymbols as eslintRemovedRootSymbols,
} from '../lib/rootNamespaceMap.js';
import {
    approvedRootSymbols as codemodApprovedRootSymbols,
    namespaceSubpaths as codemodNamespaceSubpaths,
    removedRootSymbols as codemodRemovedRootSymbols,
} from '../../Migrator/lib/namespaceMap.js';
import { onbeforeexecuteMustReturn } from '../lib/onbeforeexecuteMustReturn.js';
import { noHooksInViewModel } from '../lib/noHooksInViewModel.js';
import { noRawCommandFormMarker } from '../lib/noRawCommandFormMarker.js';
import { noReactInKernel } from '../lib/noReactInKernel.js';
import { isKernelReactSpecifier, kernelSourcePaths } from '../lib/kernelBoundary.js';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
});

// A tester using the TypeScript parser for JSX and decorator syntax.
const tsRuleTester = new RuleTester({
    languageOptions: {
        parser: tsParser,
        ecmaVersion: 'latest',
        sourceType: 'module',
        parserOptions: { ecmaFeatures: { jsx: true } },
    },
});

describe('recommended consumer coverage', () => {
    it('applies the migration guards to every source extension the codemod scans', () => {
        expect(componentsPlugin.configs.recommended[0].files).toEqual([
            '**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}',
        ]);
    });

    it('keeps the dialog guard registered under its existing rule ID', () => {
        const [recommended] = componentsPlugin.configs.recommended;
        expect(recommended.plugins['@cratis/components'].rules['no-primereact-dialog']).toBe(noPrimereactDialog);
    });
});

describe('opt-in JSX styling coverage', () => {
    it('registers both named rule exports without changing the recommended defaults', () => {
        const [recommended] = componentsPlugin.configs.recommended;
        const plugin = recommended.plugins['@cratis/components'];
        expect(plugin.rules['no-literal-jsx-color']).toBe(noLiteralJsxColor);
        expect(plugin.rules['no-inline-css-variable']).toBe(noInlineCssVariable);
        expect(recommended.rules).toEqual({
            '@cratis/components/no-primereact-dialog': 'error',
            '@cratis/components/no-root-barrel-import': 'error',
            '@cratis/components/onbeforeexecute-must-return': 'error',
            '@cratis/components/no-hooks-in-view-model': 'error',
            '@cratis/components/no-raw-command-form-marker': 'error',
        });
    });
});

const tsx = code => ({ code, filename: 'example.tsx' });
const colorError = { messageId: 'useSemanticToken' };
const variableError = { messageId: 'moveToClass' };
const optionalThemeImport = "import '@cratis/components/theme';";

tsRuleTester.run('no-literal-jsx-color', noLiteralJsxColor, {
    valid: [
        optionalThemeImport,
        '<div className="example-card" class="bg-[var(--cratis-primary-color)]" />',
        "<div style={{ color: 'var(--cratis-text-color, #abc)', outlineColor: 'currentColor' }} />",
        '<div className="bg-[#ab] bg-[#abcde] bg-[#abcdef0] bg-[#abcdefghi] bg-[#abcdefghi-sample] bg-[#abc-sample] sample#abc" />',
        "<div className=\"bg-[url(#abc)] sample.svg#abc\" style={{ fill: 'url(#abc)', background: 'url(\"sample.svg#abc\")', color: 'var(--theme, rgb(1,2,3))' }} />",
        "<div className=\"content-['#abc']\" style={{ background: '\"rgb(1,2,3) #abc\"' }} />",
        "<div title='#abc' style={{ '#abc': 'not-a-color', content: '#abc', '--offset': '#abc' }} />",
        "const unrelated = { color: '#abc' }; <div style={styles} />;",
        "<div style={{ ...{ color: '#abc' }, ['color']: '#abc', color: pick('#abc') }} className={classes('bg-[#abc]')} />",
        '<div className={`bg-[#${digits}] bg-[#abc${suffix}] bg-[rgb(1 ${green} 3)] ${prefix}#abc`} />',
        '<div className={`bg-[var(--theme, ${fallback} #abc)]`} />',
        "<div style={{ color: `rgb(1 ${green} 3)`, fill: 'rgb(1, var(--green), 3)', stroke: 'rgb(1, 2)', outlineColor: 'my-rgb(1, 2, 3)' }} />",
        "<div className={'bg-[#abc]' && variant} />",
    ].map(tsx),
    invalid: [
        ...[
            '<div className="bg-[#abc] text-[#123456]" />',
            '<div class="bg-[#abcd]" />',
            '<div className={`text-[#aabbccdd]`} />',
            '<div className={`${variant} bg-[#abc] ${size}`} />',
            "<div className={selected ? 'bg-[#abc]' : variant} />",
            "<div className={selected && ('bg-[#abc]' as string)} />",
            "<div style={{ border: '1px solid #abc', content: '#abc' }} />",
            "<div style={(({ 'background-color': ('#abc' as string) }) satisfies object)} />",
            "<div style={{ fill: 'url(#pattern) #abc' }} />",
        ].map(code => ({ ...tsx(code), errors: [colorError], output: null })),
        ...[
            'rgb(12, 34, 56)', 'rgba(12, 34, 56, .5)', 'rgb(10% 20% 30% / 50%)',
            'hsl(210, 60%, 30%)', 'hsla(210, 60%, 30%, .75)', 'hsl(.5turn 60% 30% / .75)',
        ].map(color => ({ ...tsx(`<div style={{ outline: '1px solid ${color}' }} />`), errors: [colorError] })),
        {
            ...tsx("<div style={{ borderColor: selected ? '#abc' : `rgba(1, 2, 3, .5)` }} />"),
            errors: [colorError, colorError],
        },
    ],
});

tsRuleTester.run('no-inline-css-variable', noInlineCssVariable, {
    valid: [
        optionalThemeImport,
        "<div style={{ color: active ? 'var(--active)' : 'var(--idle)', width: size ? 'var(--width)' : width }} />",
        '<div style={{ color: `var(--${token})`, width: `calc(var(--gap) + ${offset}px)` }} />',
        "<div style={{ ['color']: 'var(--theme)', ...{ width: 'var(--width)' }, height: size, opacity: 1, '--offset': offset }} />",
        '<div style={styles} />',
        "<div style={makeStyle('var(--accent)')} />",
        "<div style={active ? { color: 'var(--active)' } : { color: 'var(--idle)' }} />",
        "const style = { color: 'var(--theme)' }; <div other={{ color: 'var(--theme)' }} />;",
        "<div style={{ content: '\"var(--example)\"', backgroundImage: 'url(\"/example/var(--image)\")' }} />",
        "<div style={{ width: 'notvar(--gap)', color: 'var(--)', background: 'var(--accent', outline: 'var(--accent invalid)' }} />",
    ].map(tsx),
    invalid: [
        ...[
            "<div style={{ color: 'var(--cratis-text-color)' }} />",
            '<div style={{ border: `1px solid var( --cratis-surface-border , rgb(1, 2, 3) )` }} />',
            "<div style={{ width: 'calc(var(--example-gap) + var(--example-offset, 1px))' }} />",
            "<div style={({ color: ('var(--example-color)' as string)! } satisfies object)} />",
            "<div style={{ '--offset': 'var(--example-gap)' }} />",
        ].map(code => ({ ...tsx(code), errors: [variableError], output: null })),
        {
            ...tsx([
                '<div style={{',
                "    color: 'var(--cratis-text-color)',",
                '    width: size,',
                "    background: active ? 'var(--active)' : 'var(--idle)',",
                '}} />',
            ].join('\n')),
            errors: [{ ...variableError, line: 2, column: 12 }],
        },
    ],
});

describe('opt-in button action coverage', () => {
    it('registers the named rule export without enabling it in recommended', () => {
        const [recommended] = componentsPlugin.configs.recommended;
        expect(recommended.plugins['@cratis/components'].rules['no-inert-button']).toBe(noInertButton);
        expect(recommended.rules).not.toHaveProperty('@cratis/components/no-inert-button');
    });
});

const commonButtonImport = "import { Button } from '@cratis/components/Common';";
const inertButtonError = { messageId: 'provideAction', suggestions: null };

tsRuleTester.run('no-inert-button', noInertButton, {
    valid: [
        '<button>Save</button>',
        '<Button label="Save" />',
        "import { Button } from 'primereact/button'; <Button label='Save' />;",
        "import { Button } from '@cratis/components'; <Button label='Save' />;",
        "import { MenuButton } from '@cratis/components/Common'; <MenuButton label='Open' />;",
        "import Button from '@cratis/components/Common'; <Button label='Save' />;",
        "import type { Button } from '@cratis/components/Common'; <Button label='Save' />;",
        "import { type Button as SaveButton } from '@cratis/components/Common'; <SaveButton label='Save' />;",
        "import type * as Common from '@cratis/components/Common'; <Common.IconButton icon='example-icon' aria-label='Save' />;",
        "import { Button as SaveButton } from '@cratis/components/Common'; function render(SaveButton) { return <SaveButton label='Save' />; }",
        "import { Button as save } from '@cratis/components/Common'; <save />;",
        "import * as Common from '@cratis/components/Common'; function render(Common) { return <Common.Button label='Save' />; }",
        ...['type="submit"', 'type="reset"', 'type={kind}', 'type="invalid"'].map(type => `<button ${type}>Save</button>`),
        ...['type="submit"', 'type="reset"', 'type={kind}'].map(type => `${commonButtonImport} <Button ${type} />`),
        ...[
            'disabled', 'disabled={true}', 'disabled={pending}', 'disabled="false"',
            'aria-disabled="true"', 'aria-disabled={pending}', 'loading', 'loading={pending}',
            'onClick={save}', 'onKeyDownCapture={save}', 'onPointerUp={save}', 'onFocus={save}',
            'command="show-modal"', 'commandFor="example-dialog"', 'commandfor="example-dialog"',
            'popoverTarget="example-menu"', 'popovertarget="example-menu"',
            'href="/examples"', 'to="/examples"', 'form="example-form"', 'formAction={save}',
            '{...props}', 'ref={buttonRef}', 'pt={parts}', 'passThrough={parts}',
            'asChild', 'as="a"', 'render={renderButton}', 'trigger={trigger}',
            'label={<ExampleLabel />}', 'icon={icon}', 'children={renderContent}',
        ].map(props => `${commonButtonImport} <Button ${props} />`),
        ...[
            ['<div onClick={save}>', '</div>'],
            ['<div onPointerUpCapture={save}><section>', '</section></div>'],
            ['<div {...delegation}>', '</div>'],
            ['<div ref={delegationRef}>', '</div>'],
            ['<ExampleTrigger><>', '</></ExampleTrigger>'],
            ['<example-trigger>', '</example-trigger>'],
            ['<label>', '</label>'],
            ['<a href="/examples">', '</a>'],
            ['<div role="button">', '</div>'],
            ['<div popover="auto">', '</div>'],
            ['<form>', '</form>'],
            ['<fieldset disabled={pending}>', '</fieldset>'],
            ['<div aria-disabled="true">', '</div>'],
        ].map(([before, after]) => `${before}<button type="button">Save</button>${after}`),
        '<ExampleTrigger render={() => <button type="button">Open</button>} />',
        `${commonButtonImport} <Button><ExampleLabel /></Button>`,
        `${commonButtonImport} <Button><span children={<ExampleLabel />} /></Button>`,
        `${commonButtonImport} <Button><i onClick={save} /></Button>`,
    ].map(tsx),
    invalid: [
        ...[
            '<button type="button">Save</button>',
            '<button type="button" disabled={false} aria-disabled="false">Save</button>',
            '<fieldset disabled={false}><div><button type="button"><span>Save</span></button></div></fieldset>',
            "import { Button as SaveButton } from '@cratis/components/Common'; <SaveButton label='Save' />;",
            "import { IconButton } from '@cratis/components/Common'; <IconButton aria-label='Save' icon='example-icon' />;",
            "import * as Common from '@cratis/components/Common'; <Common.IconButton aria-label='Save' icon={<svg aria-hidden='true'><path d='M0 0' /></svg>} />;",
            "import * as Common from '@cratis/components/Common'; <><Common.Button label='Save' /></>;",
            `${commonButtonImport} <Button label="Save" loading={false} disabled={false} />`,
        ].map(code => ({ ...tsx(code), errors: [inertButtonError], output: null })),
        {
            ...tsx('<button type="button" />'),
            errors: [{ ...inertButtonError, line: 1, column: 2, endLine: 1, endColumn: 8 }],
            output: null,
        },
    ],
});

describe('root namespace map parity', () => {
    it('keeps the ESLint and codemod namespace maps identical', () => {
        expect(eslintNamespaceSubpaths).toEqual(codemodNamespaceSubpaths);
    });

    it('keeps the ESLint and codemod setup allowlists identical', () => {
        expect([...eslintApprovedRootSymbols].sort()).toEqual(
            [...codemodApprovedRootSymbols].sort(),
        );
    });

    it('keeps the ESLint and codemod removed-root sets identical', () => {
        expect([...eslintRemovedRootSymbols].sort()).toEqual(
            [...codemodRemovedRootSymbols].sort(),
        );
    });
});

tsRuleTester.run('no-root-barrel-import', noRootBarrelImport, {
    valid: [
        // Subpath imports are always fine, whatever the export.
        "import { CommandDialog } from '@cratis/components/CommandDialog';",
        "import { DataPage } from '@cratis/components/DataPage';",
        "import { useState } from 'react';",
        "import Canvas = require('@cratis/components/Canvas');",
        'import Canvas = Components.Canvas;',
        "const canvas = await import('@cratis/components/Canvas');",
        "const canvas = require('@cratis/components/Canvas');",
        // Not the same package — a longer name that merely starts the same.
        "import x from '@cratis/components-extra';",
        // Approved setup symbols remain importable from the root, singly, combined, aliased,
        // and as types.
        "import { CratisComponentsProvider } from '@cratis/components';",
        "import { CratisComponentsProvider, cratisDefaults, mergeCratisComponentsConfig } from '@cratis/components';",
        "import { CratisComponentsProvider as Provider } from '@cratis/components';",
        "import type { CratisComponentsConfig, CratisComponentsProviderProps } from '@cratis/components';",
        "import { type CratisComponentsConfig } from '@cratis/components';",
        "import { useCratisComponentsConfig } from '@cratis/components';",
        "import type { CratisComponentsMessages, CratisPaginatorMessages, CratisDatePickerMessages, CratisDropdownMessages, CratisDialogMessages, CratisStepperMessages, CratisNotificationsMessages, CratisDataTableMessages, CratisFilterMessages, CratisColumnFilterMessages, CratisCommandMessages, CratisControlMessages, CratisLanguageSelectorMessages } from '@cratis/components';",
        // Re-exporting an approved setup symbol from the root is fine too.
        "export { CratisComponentsProvider } from '@cratis/components';",
        // The 'allow' option still permits an exact specifier wholesale.
        {
            code: "import { Canvas } from '@cratis/components';",
            options: [{ allow: ['@cratis/components'] }],
        },
    ],
    invalid: [
        {
            // A single namespace is autofixed to its subpath, as a namespace import.
            code: "import { Canvas } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
            ],
            output: "import * as Canvas from '@cratis/components/Canvas';",
        },
        {
            // 'import type' is preserved on the generated namespace import.
            code: "import type { Canvas } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
            ],
            output: "import type * as Canvas from '@cratis/components/Canvas';",
        },
        {
            // A per-specifier 'type' modifier is honored the same way.
            code: "import { type Canvas } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
            ],
            output: "import type * as Canvas from '@cratis/components/Canvas';",
        },
        {
            // Aliases are preserved on the generated namespace import.
            code: "import { Canvas as C } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
            ],
            output: "import * as C from '@cratis/components/Canvas';",
        },
        {
            // The former root CommandStepper namespace was the complete CommandDialog module,
            // not the narrower dedicated CommandStepper subpath. Preserve module identity.
            code: "import { CommandStepper as StepperNS } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'CommandStepper',
                        packageName: '@cratis/components',
                        subpath: 'CommandDialog',
                    },
                },
            ],
            output: "import * as StepperNS from '@cratis/components/CommandDialog';",
        },
        {
            // 'Types' is the one namespace whose subpath differs in casing from its name.
            code: "import { Types } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Types',
                        packageName: '@cratis/components',
                        subpath: 'types',
                    },
                },
            ],
            output: "import * as Types from '@cratis/components/types';",
        },
        {
            // Several namespaces in one import become one subpath import each, in order.
            code: "import { Canvas, Common } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Common',
                        packageName: '@cratis/components',
                        subpath: 'Common',
                    },
                },
            ],
            output: "import * as Canvas from '@cratis/components/Canvas';\nimport * as Common from '@cratis/components/Common';",
        },
        {
            // A mixed import is split: the approved symbol stays at the root, the namespace moves.
            code: "import { CratisComponentsProvider, Canvas } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
            ],
            output: "import { CratisComponentsProvider } from '@cratis/components';\nimport * as Canvas from '@cratis/components/Canvas';",
        },
        {
            // An unrelated existing subpath import on the line above is left completely alone.
            code: "import { Dialog } from '@cratis/components/Dialogs';\nimport { Canvas } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
            ],
            output: "import { Dialog } from '@cratis/components/Dialogs';\nimport * as Canvas from '@cratis/components/Canvas';",
        },
        {
            // A symbol that is neither an approved setup symbol nor a known namespace (it only
            // exists *inside* the Common namespace) is flagged but never guessed at — no autofix.
            code: "import { Button } from '@cratis/components';",
            errors: [
                {
                    messageId: 'unknownSymbol',
                    data: { name: 'Button', packageName: '@cratis/components' },
                },
            ],
            output: null,
        },
        {
            // An unknown specifier alongside an approved one: still flagged, still no fix, and the
            // approved symbol never gets a spurious report.
            code: "import { CratisComponentsProvider, Button } from '@cratis/components';",
            errors: [
                {
                    messageId: 'unknownSymbol',
                    data: { name: 'Button', packageName: '@cratis/components' },
                },
            ],
            output: null,
        },
        {
            // An unknown specifier alongside a namespace: the namespace is still reported (rich
            // guidance), but neither gets autofixed — never guess at the whole statement.
            code: "import { Canvas, Button } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
                {
                    messageId: 'unknownSymbol',
                    data: { name: 'Button', packageName: '@cratis/components' },
                },
            ],
            output: null,
        },
        {
            // Components 3 exposed this renderer namespace, but Components 4 has no replacement subpath.
            code: "import { Compatibility as PrimeCompatibility } from '@cratis/components';",
            errors: [
                {
                    messageId: 'removedCompatibilitySymbol',
                    data: { name: 'Compatibility' },
                },
            ],
            output: null,
        },
        {
            code: "import type { PrimeReact11PassThroughComponent } from '@cratis/components';",
            errors: [
                {
                    messageId: 'removedCompatibilitySymbol',
                    data: { name: 'PrimeReact11PassThroughComponent' },
                },
            ],
            output: null,
        },
        {
            code: "import { Chat, Compatibility } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: {
                        name: 'Chat',
                        packageName: '@cratis/components',
                        subpath: 'Chat',
                    },
                },
                {
                    messageId: 'removedCompatibilitySymbol',
                    data: { name: 'Compatibility' },
                },
            ],
            output: null,
        },
        {
            // A namespace import of the whole package cannot be safely rewritten.
            code: "import * as Components from '@cratis/components';",
            errors: [
                {
                    messageId: 'ambiguousImport',
                    data: { packageName: '@cratis/components' },
                },
            ],
            output: null,
        },
        {
            // A default import — the package has no default export — is equally ambiguous.
            code: "import Components from '@cratis/components';",
            errors: [{ messageId: 'ambiguousImport' }],
            output: null,
        },
        {
            // A side-effect-only import has no binding to infer a subpath from.
            code: "import '@cratis/components';",
            errors: [{ messageId: 'ambiguousImport' }],
            output: null,
        },
        {
            // TypeScript import assignments bind the whole package namespace and cannot be split.
            code: "import Components = require('@cratis/components');",
            errors: [{ messageId: 'ambiguousImport' }],
            output: null,
        },
        {
            // Dynamic imports cannot be mapped without analyzing later member access.
            code: "const Components = await import('@cratis/components');",
            errors: [{ messageId: 'ambiguousImport' }],
            output: null,
        },
        {
            // CommonJS require calls have the same ambiguity.
            code: "const Components = require('@cratis/components');",
            errors: [{ messageId: 'ambiguousImport' }],
            output: null,
        },
        {
            // Re-exporting a namespace gets subpath guidance but is never autofixed.
            code: "export { Canvas } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpathExport',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
            ],
            output: null,
        },
        {
            // The export alias is preserved in the guidance name; the check is on the source-side name.
            code: "export { Canvas as CanvasNS } from '@cratis/components';",
            errors: [
                {
                    messageId: 'useNamespaceSubpathExport',
                    data: {
                        name: 'Canvas',
                        packageName: '@cratis/components',
                        subpath: 'Canvas',
                    },
                },
            ],
            output: null,
        },
        {
            code: "export { Button } from '@cratis/components';",
            errors: [
                {
                    messageId: 'unknownSymbolExport',
                    data: { name: 'Button', packageName: '@cratis/components' },
                },
            ],
            output: null,
        },
        {
            code: "export { primeReact11PassThroughSentinelPreset } from '@cratis/components';",
            errors: [
                {
                    messageId: 'removedCompatibilitySymbolExport',
                    data: { name: 'primeReact11PassThroughSentinelPreset' },
                },
            ],
            output: null,
        },
        {
            code: "export * from '@cratis/components';",
            errors: [
                {
                    messageId: 'ambiguousExport',
                    data: { packageName: '@cratis/components' },
                },
            ],
            output: null,
        },
        {
            code: "export * as Everything from '@cratis/components';",
            errors: [{ messageId: 'ambiguousExport' }],
            output: null,
        },
        {
            // Configurable package name — the Cratis namespace map still applies to it.
            code: "import { Canvas } from '@acme/ui';",
            options: [{ packageName: '@acme/ui' }],
            errors: [
                {
                    messageId: 'useNamespaceSubpath',
                    data: { name: 'Canvas', packageName: '@acme/ui', subpath: 'Canvas' },
                },
            ],
            output: "import * as Canvas from '@acme/ui/Canvas';",
        },
    ],
});

ruleTester.run('no-primereact-dialog', noPrimereactDialog, {
    valid: [
        "import { CommandDialog } from '@cratis/components/CommandDialog';",
        "import { Dialog } from '@cratis/components/Dialogs';",
        "import { Button } from 'primereact/button';",
    ],
    invalid: [
        {
            code: "import { Dialog } from 'primereact/dialog';",
            errors: [{ messageId: 'useWrapper', data: { source: 'primereact/dialog' } }],
        },
        {
            code: "import Dialog from 'primereact/dialog';",
            errors: [{ messageId: 'useWrapper' }],
        },
        {
            code: "export { Dialog } from 'primereact/dialog';",
            errors: [{ messageId: 'useWrapper' }],
        },
    ],
});

const withMappedControls = code => ({ code, options: [{ mappedControls: true }] });
const mappedControlError = (source, control) => ({
    messageId: 'useMappedControl',
    data: { source, control, name: control, path: '@cratis/components/Common' },
});

// Keep the original fixtures above and exercise the opt-in and legacy paths separately.
tsRuleTester.run('no-primereact-dialog options', noPrimereactDialog, {
    valid: [
        ...[
            "import { ButtonProps as Button } from 'primereact/button';",
            "export { CheckboxProps as Checkbox } from 'primereact/checkbox';",
            "import type { Button } from 'primereact/button';",
            "import { type Button } from 'primereact/button';",
            "export type { Checkbox } from 'primereact/checkbox';",
            "export { type Checkbox } from 'primereact/checkbox';",
            "export type * from 'primereact/checkbox';",
            "import Button from 'primereact/button';",
            "import * as controls from 'primereact/button';",
            "export * as controls from 'primereact/button';",
            "import 'primereact/button';",
            "import { Button } from 'primereact/button/button.esm.js';",
            "import { Dropdown } from 'primereact/dropdown';",
            "import { Button, Checkbox } from '@cratis/components/Common';",
            "import { primeReactUiLibrary } from '@cratis/components.primereact';",
            "import { primeReact10UiLibrary } from '@cratis/components.primereact10';",
            "import { muiUiLibrary } from '@cratis/components.mui';",
            "import { designsystemetUiLibrary } from '@cratis/components.designsystemet';",
            optionalThemeImport,
            "const lazy = import('primereact/button'); const required = require('primereact/checkbox');",
        ].map(withMappedControls),
        {
            code: "import { Button } from 'primereact/button'; export * from 'primereact/checkbox';",
            options: [{ mappedControls: false }],
        },
        {
            code: "import { Dialog } from 'primereact/dialog';",
            options: [{ source: 'example-controls/dialog', mappedControls: true }],
        },
    ],
    invalid: [
        {
            ...withMappedControls("import { Button as SaveButton } from 'primereact/button';"),
            errors: [{ ...mappedControlError('primereact/button', 'Button'), column: 10 }],
        },
        {
            ...withMappedControls("export { Checkbox as Choice } from 'primereact/checkbox';"),
            errors: [{ ...mappedControlError('primereact/checkbox', 'Checkbox'), column: 10 }],
        },
        {
            ...withMappedControls("export * from 'primereact/checkbox';"),
            errors: [{
                messageId: 'useMappedReExports',
                column: 15,
                data: { source: 'primereact/checkbox', replacements: "'Checkbox' from '@cratis/components/Common'" },
            }],
        },
        {
            ...withMappedControls("import { CheckboxProps, Checkbox } from 'primereact/checkbox';"),
            errors: [mappedControlError('primereact/checkbox', 'Checkbox')],
        },
        ...[
            "export * from 'primereact/dialog';",
            "import * as dialogs from 'primereact/dialog';",
            "import type { Dialog } from 'primereact/dialog';",
            "import 'primereact/dialog';",
        ].map(code => ({ code, errors: [{ messageId: 'useWrapper' }] })),
        {
            code: "export * from 'example-controls/dialog';",
            options: [{ source: 'example-controls/dialog' }],
            errors: [{ messageId: 'useWrapper', data: { source: 'example-controls/dialog' } }],
        },
        {
            code: "import { Button } from 'primereact/button';",
            options: [{ source: 'primereact/button', mappedControls: true }],
            errors: [{ messageId: 'useWrapper', column: 24, data: { source: 'primereact/button' } }],
        },
    ],
});

tsRuleTester.run('onbeforeexecute-must-return', onbeforeexecuteMustReturn, {
    valid: [
        // Expression-bodied arrow always returns.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const a = <CommandDialog onBeforeExecute={values => values} />;",
        // Block body that returns the values.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const b = <CommandDialog onBeforeExecute={(values) => { values.id = '1'; return values; }} />;",
        // Object and variable forms have no resolvable owning component.
        'const c = { onBeforeExecute: (v) => { log(v); } };',
        'const onBeforeExecute = (v) => { log(v); };',
        "import { CommandScope } from '@cratis/arc.react/commands'; const scope = <CommandScope onBeforeExecute={(command) => { log(command); }} />;",
        'const unknown = <CommandDialog onBeforeExecute={() => { log(); }} />;',
        "import { CommandDialog } from 'other-package'; const other = <CommandDialog onBeforeExecute={() => { log(); }} />;",
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const shadow = ((CommandDialog) => <CommandDialog onBeforeExecute={() => { log(); }} />)(Other);",
        // A nested callback returning nothing does not count against the outer return.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const d = <CommandDialog onBeforeExecute={(v) => { [1].forEach(() => {}); return v; }} />;",
        // Unrelated callbacks are never flagged, even when they return nothing.
        'const e = <button onClick={() => { doThing(); }} />;',
        // Another prop of a transformer component is not a transformer.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const f = <CommandDialog onConfirm={() => { log(); }} />;",
        // Only the callback that is the prop's own value is the transformer.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const g = <CommandDialog onBeforeExecute={wrap(() => { log(); })} />;",
        // A callback passed as a child is not the onBeforeExecute prop.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const h = <CommandDialog>{() => { log(); }}</CommandDialog>;",
        // A returned value on any own path satisfies the rule; it does no full path analysis.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const i = <CommandDialog onBeforeExecute={function (v) { if (v.ready) { return v; } }} />;",
        // A nested function returning nothing inside the returned value is not this callback's return.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const j = <CommandDialog onBeforeExecute={(v) => { return v.map(() => { return; }); }} />;",
        // Type-only imports, default imports and other exports of a transformer package are not transformers.
        "import type { CommandDialog } from '@cratis/components/CommandDialog'; const k = <CommandDialog onBeforeExecute={() => { log(); }} />;",
        "import { type CommandDialog } from '@cratis/components/CommandDialog'; const l = <CommandDialog onBeforeExecute={() => { log(); }} />;",
        "import CommandDialog from '@cratis/components/CommandDialog'; const m = <CommandDialog onBeforeExecute={() => { log(); }} />;",
        "import { Other } from '@cratis/components/CommandDialog'; const n = <Other onBeforeExecute={() => { log(); }} />;",
        "import { CommandDialog } from '@cratis/components/CommandStepper'; const o = <CommandDialog onBeforeExecute={() => { log(); }} />;",
        // A namespace only marks the transformer exports it names, and only as a member tag.
        "import * as Dialogs from '@cratis/components/CommandDialog'; const p = <Dialogs.Other onBeforeExecute={() => { log(); }} />;",
        "import * as CommandDialog from '@cratis/components/CommandDialog'; const q = <CommandDialog onBeforeExecute={() => { log(); }} />;",
        "import * as Dialogs from '@cratis/components/CommandDialog'; const r = <Dialogs.CommandDialog.Inner onBeforeExecute={() => { log(); }} />;",
        // A named import is not a namespace, so a member of it is not a transformer.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; const s = <CommandDialog.Inner onBeforeExecute={() => { log(); }} />;",
        // A local binding that shadows the import is not the imported transformer.
        "import { CommandDialog } from '@cratis/components/CommandDialog'; function T() { const CommandDialog = Other; return <CommandDialog onBeforeExecute={() => { log(); }} />; }",
    ],
    invalid: [
        {
            code: "import { CommandDialog as Dialog } from '@cratis/components/CommandDialog'; const a = <Dialog onBeforeExecute={(values) => { doSideEffect(values); }} />;",
            errors: [{ messageId: 'missingReturn' }],
        },
        {
            code: "import { StepperCommandDialog } from '@cratis/components/CommandDialog'; const b = <StepperCommandDialog onBeforeExecute={function (values) { doSideEffect(values); }} />;",
            errors: [{ messageId: 'missingReturn' }],
        },
        {
            code: "import { CommandForm as Form } from '@cratis/arc.react/commands'; const c = <Form onBeforeExecute={(values) => { return; }} />;",
            errors: [{ messageId: 'emptyReturn' }],
        },
        {
            code: "import { CommandStepper } from '@cratis/components/CommandStepper'; const d = <CommandStepper onBeforeExecute={(v) => { log(v); }} />;",
            errors: [{ messageId: 'missingReturn' }],
        },
        {
            code: "import * as Dialogs from '@cratis/components/CommandDialog'; const d = <Dialogs.CommandDialog onBeforeExecute={(v) => { log(v); }} />;",
            errors: [{ messageId: 'missingReturn' }],
        },
        {
            // A missing return is reported on the callback itself.
            code: "import { CommandDialog } from '@cratis/components/CommandDialog';\nconst e = <CommandDialog onBeforeExecute={(v) => { log(v); }} />;",
            errors: [{ messageId: 'missingReturn', line: 2, column: 43, endLine: 2, endColumn: 61 }],
        },
        {
            // Only the first bare return is reported, at that statement, even beside a valued return.
            code: "import { CommandForm } from '@cratis/arc.react/commands';\nconst f = <CommandForm onBeforeExecute={function (v) { if (v.a) return; if (v.b) return; return v; }} />;",
            errors: [{ messageId: 'emptyReturn', line: 2, column: 65, endLine: 2, endColumn: 72 }],
        },
        {
            // A return inside a nested function or declaration is not the callback's own return.
            code: "import { CommandDialog } from '@cratis/components/CommandDialog'; const g = <CommandDialog onBeforeExecute={(v) => { const f = () => { return v; }; const g = function () { return v; }; function h() { return v; } run(f, g, h); }} />;",
            errors: [{ messageId: 'missingReturn' }],
        },
        {
            // An imported transformer is still resolved from inside a nested scope.
            code: "import { CommandStepper } from '@cratis/components/CommandDialog'; function Page() { return <CommandStepper onBeforeExecute={(v) => { log(v); }} />; }",
            errors: [{ messageId: 'missingReturn' }],
        },
        {
            // A string import name is matched like an identifier.
            code: "import { 'CommandDialog' as Dialog } from '@cratis/components/CommandDialog'; const h = <Dialog onBeforeExecute={(v) => { log(v); }} />;",
            errors: [{ messageId: 'missingReturn' }],
        },
        {
            // A namespace member tag for any transformer the subpath exports.
            code: "import * as Stepper from '@cratis/components/CommandStepper'; const i = <Stepper.CommandStepper onBeforeExecute={function (v) { return; }} />;",
            errors: [{ messageId: 'emptyReturn' }],
        },
    ],
});

describe('onbeforeexecute-must-return message wording', () => {
    // The runtime guard (applyBeforeExecute) falls back to the current object and warns instead
    // of executing with `undefined`; in-place mutations may remain, while replacement values are
    // discarded. Keep the rule aligned with that behavior rather than the pre-guard data-loss claim.
    const { missingReturn, emptyReturn } = onbeforeexecuteMustReturn.meta.messages;

    it('does not claim the command executes with undefined values', () => {
        expect(missingReturn).not.toMatch(/executes.*undefined/i);
        expect(emptyReturn).not.toMatch(/executes.*undefined/i);
    });

    it('does not claim values are wiped', () => {
        expect(missingReturn).not.toMatch(/wipe/i);
        expect(emptyReturn).not.toMatch(/wipe/i);
    });

    it('describes the guarded fallback and discarded replacement value', () => {
        expect(missingReturn).toMatch(/falls back to the current object/);
        expect(missingReturn).toMatch(/logs a warning/);
        expect(missingReturn).toMatch(/replacement value is discarded/);
        expect(emptyReturn).toMatch(/falls back to the current object/);
        expect(emptyReturn).toMatch(/logs a warning/);
        expect(emptyReturn).toMatch(/replacement value is discarded/);
    });
});

tsRuleTester.run('no-hooks-in-view-model', noHooksInViewModel, {
    valid: [
        // A view model with no hooks.
        'class FooViewModel { select(id) { this.selected = id; } }',
        // A *ViewModel calling a plain method is fine.
        'class BarViewModel { compute() { return this.transform(); } }',
        // A non-view-model class may use hooks (it is a component/helper, not a VM).
        'class Helper { render() { const x = useState(0); return x; } }',
        // An injectable view model with only injected collaborators.
        '@injectable class BazViewModel { constructor(private readonly svc) {} load() { return this.svc.get(); } }',
        // Names that only start like a hook, and computed members, are not hooks.
        'class FooViewModel { run() { use(); useful(); user(); this.useful(); this.used(); this[useState](); } }',
        // Constructing is not calling a hook.
        'class FooViewModel { run() { return [new useThing(), new Items.use()]; } }',
        // A nested class is a different subject, even inside a view model method.
        'class FooViewModel { make() { return class Inner { run() { useState(0); } }; } }',
        'class FooViewModel { make() { class Inner { run() { useState(0); } } return Inner; } }',
        // Only the class body is walked, not its heritage clause.
        'class FooViewModel extends useBase() { }',
        // A class only becomes a view model by its name ending, an injectable decorator, or registration.
        'class FooViewModels { run() { useState(0); } }',
        'class ViewModelHelper { run() { useState(0); } }',
        '@observable class Foo { run() { useState(0); } }',
        '@di.observable() class Foo { run() { useState(0); } }',
        'class Vm { run() { useState(0); } } const C = withViewModel(views.Vm, () => null);',
        // An anonymous class expression is a view model only by the same signals as a declaration.
        'const Helper = class { run() { useState(0); } };',
        'const FooViewModels = class { run() { useState(0); } };',
        'const Vm = class { run() { useState(0); } }; const C = withViewModel(Other, () => null);',
    ],
    invalid: [
        {
            // Generated Arc proxy .use() inside a *ViewModel.
            code: 'class FooViewModel { load() { const [x] = AllAuthors.use(); return x; } }',
            errors: [{ messageId: 'noHook', data: { name: '.use' } }],
        },
        {
            // A React hook inside an @injectable view model.
            code: '@injectable class Bar { method() { const s = useState(0); return s; } }',
            errors: [{ messageId: 'noHook', data: { name: 'useState' } }],
        },
        {
            // A class registered via withViewModel, even without the naming/decorator signals.
            code: 'class Vm { method() { useIdentity(); } } const C = withViewModel(Vm, () => null);',
            errors: [{ messageId: 'noHook', data: { name: 'useIdentity' } }],
        },
        {
            // Registration later in the file, through a member call, still marks the class.
            code: 'const C = Arc.withViewModel(Vm, () => null); class Vm { method() { useIdentity(); } }',
            errors: [{ messageId: 'noHook', data: { name: 'useIdentity' } }],
        },
        {
            // A called injectable decorator and a named class expression are view models too.
            code: 'const Foo = @injectable() class Foo { method() { return useMemo(() => 1, []); } };',
            errors: [{ messageId: 'noHook', data: { name: 'useMemo' } }],
        },
        {
            // A member-expression injectable decorator, called or not, marks a view model.
            code: '@di.injectable() class Foo { run() { useState(0); } }',
            errors: [{ messageId: 'noHook', data: { name: 'useState' } }],
        },
        {
            code: '@di.injectable class Foo { run() { useState(0); } }',
            errors: [{ messageId: 'noHook', data: { name: 'useState' } }],
        },
        {
            // An anonymous class expression named by its variable, as a declaration is named.
            code: 'const FooViewModel = class { run() { useState(0); } };',
            errors: [{ messageId: 'noHook', data: { name: 'useState' } }],
        },
        {
            // An anonymous class expression registered via withViewModel through its variable.
            code: 'const Vm = class { run() { useIdentity(); } }; const C = withViewModel(Vm, () => null);',
            errors: [{ messageId: 'noHook', data: { name: 'useIdentity' } }],
        },
        {
            // Every hook call in fields, getters, constructors and nested functions is reported at the call.
            code: 'class FooViewModel {\n    value = useState(0);\n    get x() { return Query.useSuspense(); }\n    constructor() { this.y = () => Stream.useChangeStream(); }\n}',
            errors: [
                { messageId: 'noHook', data: { name: 'useState' }, line: 2, column: 13, endLine: 2, endColumn: 24 },
                { messageId: 'noHook', data: { name: '.useSuspense' }, line: 3, column: 22, endLine: 3, endColumn: 41 },
                { messageId: 'noHook', data: { name: '.useChangeStream' }, line: 4, column: 36, endLine: 4, endColumn: 60 },
            ],
        },
        {
            // A view model nested in another is reported once, as its own subject.
            code: 'class FooViewModel { run() { class InnerViewModel { go() { useThing(); } } return InnerViewModel; } }',
            errors: [{ messageId: 'noHook', data: { name: 'useThing' } }],
        },
        {
            // A bare .use() member call and a digit after use are hooks.
            code: 'class BarViewModel { run() { Items.use(); use3d(); } }',
            errors: [
                { messageId: 'noHook', data: { name: '.use' } },
                { messageId: 'noHook', data: { name: 'use3d' } },
            ],
        },
    ],
});

describe('kernel boundary inventory', () => {
    it('exposes one canonical list to the repository config', () => {
        expect(kernelSourcePaths).toContain('Source/PivotViewer/engine/store.ts');
        expect(kernelSourcePaths).toContain('Source/SchemaEditor/schemaHelpers.ts');
    });

    it.each([
        'react',
        'react/jsx-runtime',
        'react-dom',
        'react-dom/client',
        'react-aria-components',
        'react-aria-components/Button',
    ])('classifies React kernel dependency %s', (specifier) => {
        expect(isKernelReactSpecifier(specifier)).toBe(true);
    });

    it.each([
        'reactive',
        'react-dom-extra',
        'react-aria',
        'react-aria-components-extra',
        '@react/components',
    ])('allows near-miss kernel dependency %s', (specifier) => {
        expect(isKernelReactSpecifier(specifier)).toBe(false);
    });
});

tsRuleTester.run('no-react-in-kernel', noReactInKernel, {
    valid: [
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "import { compute } from 'reactive'; compute();",
        },
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "const renderer = await import('react-dom-extra'); void renderer;",
        },
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "const document = { title: 'local' }; document.title;",
        },
        {
            filename: 'Source/Canvas/Canvas.tsx',
            code: "import React from 'react'; document.createElement('div'); void React;",
        },
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "import type { Event } from './events'; const event = {} as Event; void event;",
        },
    ],
    invalid: [
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "import React from 'react'; void React;",
            errors: [
                {
                    messageId: 'forbiddenDependency',
                    data: {
                        file: 'Source/PivotViewer/engine/store.ts',
                        specifier: 'react',
                    },
                },
            ],
        },
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "import { createRoot } from 'react-dom/client'; void createRoot;",
            errors: [{ messageId: 'forbiddenDependency' }],
        },
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "const aria = await import('react-aria-components/Button'); void aria;",
            errors: [{ messageId: 'forbiddenDependency' }],
        },
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "const server = require('react-dom/server'); void server;",
            errors: [{ messageId: 'forbiddenDependency' }],
        },
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "export { useState } from 'react';",
            errors: [{ messageId: 'forbiddenDependency' }],
        },
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: "document.createElement('div');",
            languageOptions: { globals: { document: 'readonly' } },
            errors: [
                {
                    messageId: 'forbiddenBrowserGlobal',
                    data: {
                        file: 'Source/PivotViewer/engine/store.ts',
                        name: 'document',
                    },
                },
            ],
        },
        {
            filename: 'Source/PivotViewer/engine/store.ts',
            code: 'const element = {} as HTMLElement; void element;',
            errors: [{ messageId: 'forbiddenBrowserGlobal' }],
        },
    ],
});

tsRuleTester.run('no-raw-command-form-marker', noRawCommandFormMarker, {
    valid: [
        // The sanctioned way to mark and to test, in both directions.
        'markAsCommandFormField(MyField);',
        'markAsCommandFormColumn(MyColumn);',
        'if (isCommandFormField(component)) { wrap(component); }',
        'if (isCommandFormColumn(component)) { layout(component); }',
        // Referring to the exported constant rather than repeating the literal.
        'MyField.displayName = CommandFormFieldDisplayName;',
        'if (component.displayName === CommandFormFieldDisplayName) { wrap(component); }',
        // Declaring the constants themselves — the one place the literal belongs.
        "export const CommandFormFieldDisplayName = 'CommandFormField';",
        "export const CommandFormColumnDisplayName = 'CommandFormColumn';",
        // displayName used as the diagnostic label it is meant to be.
        "MyDialog.displayName = 'MyDialog';",
        "StepperPanel.displayName = 'StepperPanel';",
        'const label = `DialogWrapper(${Component.displayName})`;',
        // A different property that happens to hold the same string.
        "const meta = { kind: 'CommandFormField' };",
        // Comparing a non-displayName property.
        "if (component.name === 'CommandFormField') { legacy(component); }",
    ],
    invalid: [
        {
            code: "MyField.displayName = 'CommandFormField';",
            errors: [
                {
                    messageId: 'useMarkHelper',
                    data: { helper: 'markAsCommandFormField', name: 'CommandFormField' },
                },
            ],
        },
        {
            code: "MyColumn.displayName = 'CommandFormColumn';",
            errors: [
                {
                    messageId: 'useMarkHelper',
                    data: {
                        helper: 'markAsCommandFormColumn',
                        name: 'CommandFormColumn',
                    },
                },
            ],
        },
        {
            // Computed member access is the same stamp.
            code: "MyField['displayName'] = 'CommandFormField';",
            errors: [
                {
                    messageId: 'useMarkHelper',
                    data: { helper: 'markAsCommandFormField', name: 'CommandFormField' },
                },
            ],
        },
        {
            // Set through an object literal, e.g. Object.assign.
            code: "Object.assign(MyField, { displayName: 'CommandFormField' });",
            errors: [
                {
                    messageId: 'useMarkHelper',
                    data: { helper: 'markAsCommandFormField', name: 'CommandFormField' },
                },
            ],
        },
        {
            code: "if (component.displayName === 'CommandFormField') { wrap(component); }",
            errors: [
                {
                    messageId: 'usePredicate',
                    data: { helper: 'isCommandFormField', name: 'CommandFormField' },
                },
            ],
        },
        {
            // Reversed operand order.
            code: "if ('CommandFormColumn' === component.displayName) { layout(component); }",
            errors: [
                {
                    messageId: 'usePredicate',
                    data: { helper: 'isCommandFormColumn', name: 'CommandFormColumn' },
                },
            ],
        },
        {
            // Negated comparison misses a renamed field just as badly.
            code: "if (component.displayName !== 'CommandFormField') { return child; }",
            errors: [
                {
                    messageId: 'usePredicate',
                    data: { helper: 'isCommandFormField', name: 'CommandFormField' },
                },
            ],
        },
        {
            // The cast form this package used before the marker existed.
            code: "if ((component as { displayName?: string }).displayName === 'CommandFormField') { wrap(component); }",
            errors: [
                {
                    messageId: 'usePredicate',
                    data: { helper: 'isCommandFormField', name: 'CommandFormField' },
                },
            ],
        },
    ],
});
