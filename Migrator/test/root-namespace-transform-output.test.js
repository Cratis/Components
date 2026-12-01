// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, expect, it } from 'vitest';
import { transformSource } from '../lib/transform.js';

const cases = [
    {
        name: 'rewrites a single namespace import',
        input: [
            "import { Canvas } from '@cratis/components';",
            'export const x = Canvas;',
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            'export const x = Canvas;',
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'rewrites several namespaces in left-to-right order',
        input: [
            "import { Toolbar, Canvas, Types } from '@cratis/components';",
            '',
        ],
        output: [
            "import * as Toolbar from '@cratis/components/Toolbar';",
            "import * as Canvas from '@cratis/components/Canvas';",
            "import * as Types from '@cratis/components/types';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'preserves an alias',
        input: [
            "import { Canvas as C, Dialogs as D } from '@cratis/components';",
            '',
        ],
        output: [
            "import * as C from '@cratis/components/Canvas';",
            "import * as D from '@cratis/components/Dialogs';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'maps CommandStepper to the CommandDialog module and Types to the lowercase subpath',
        input: [
            "import { CommandStepper, Types as T } from '@cratis/components';",
            '',
        ],
        output: [
            "import * as CommandStepper from '@cratis/components/CommandDialog';",
            "import * as T from '@cratis/components/types';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'honors a type-only declaration',
        input: [
            "import type { Canvas, CratisComponentsConfig } from '@cratis/components';",
            '',
        ],
        output: [
            "import type { CratisComponentsConfig } from '@cratis/components';",
            "import type * as Canvas from '@cratis/components/Canvas';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'honors per-specifier type modifiers',
        input: [
            "import { type Canvas, Dialogs, type CratisComponentsConfig, CratisComponentsProvider } from '@cratis/components';",
            '',
        ],
        output: [
            "import { type CratisComponentsConfig, CratisComponentsProvider } from '@cratis/components';",
            "import type * as Canvas from '@cratis/components/Canvas';",
            "import * as Dialogs from '@cratis/components/Dialogs';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'honors a per-specifier type modifier inside a type-only declaration',
        input: [
            "import type { type Canvas, type CratisComponentsConfig } from '@cratis/components';",
            '',
        ],
        output: [
            "import type { CratisComponentsConfig } from '@cratis/components';",
            "import type * as Canvas from '@cratis/components/Canvas';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'splits approved setup symbols from namespaces and keeps setup aliases',
        input: [
            "import { CratisComponentsProvider as Provider, Canvas, useCratisIcon } from '@cratis/components';",
            '',
        ],
        output: [
            "import { CratisComponentsProvider as Provider, useCratisIcon } from '@cratis/components';",
            "import * as Canvas from '@cratis/components/Canvas';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'leaves an import of only approved setup symbols untouched',
        input: [
            "import { CratisComponentsProvider, type CratisComponentsConfig } from '@cratis/components';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'leaves an empty named import untouched',
        input: [
            "import {} from '@cratis/components';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'refuses an unknown symbol beside a namespace',
        input: [
            '// leading',
            "import { Canvas, Unknown, Other as O } from '@cratis/components';",
            '',
        ],
        diagnostics: [
            [2, 18, "'Unknown' is not a recognized '@cratis/components' root export (neither an approved setup symbol nor a known namespace). Leaving this import untouched — add 'Unknown' to the migration map, or migrate it by hand."],
            [2, 27, "'Other' is not a recognized '@cratis/components' root export (neither an approved setup symbol nor a known namespace). Leaving this import untouched — add 'Other' to the migration map, or migrate it by hand."],
        ],
    },
    {
        name: 'refuses a removed compatibility export',
        input: [
            "import { Compatibility, Canvas } from '@cratis/components';",
            "import { primeReact11PassThroughSentinelAttribute as attr } from '@cratis/components';",
            '',
        ],
        diagnostics: [
            [1, 10, "'Compatibility' was a Components 3 PrimeReact compatibility export and has no Components 4 subpath. Leaving this import untouched — migrate renderer slots to typed Cratis parts and remove the compatibility export manually."],
            [2, 10, "'primeReact11PassThroughSentinelAttribute' was a Components 3 PrimeReact compatibility export and has no Components 4 subpath. Leaving this import untouched — migrate renderer slots to typed Cratis parts and remove the compatibility export manually."],
        ],
    },
    {
        name: 'refuses object prototype names as unknown symbols',
        input: [
            "import { toString, constructor, hasOwnProperty } from '@cratis/components';",
            '',
        ],
        diagnostics: [
            [1, 10, "'toString' is not a recognized '@cratis/components' root export (neither an approved setup symbol nor a known namespace). Leaving this import untouched — add 'toString' to the migration map, or migrate it by hand."],
            [1, 20, "'constructor' is not a recognized '@cratis/components' root export (neither an approved setup symbol nor a known namespace). Leaving this import untouched — add 'constructor' to the migration map, or migrate it by hand."],
            [1, 33, "'hasOwnProperty' is not a recognized '@cratis/components' root export (neither an approved setup symbol nor a known namespace). Leaving this import untouched — add 'hasOwnProperty' to the migration map, or migrate it by hand."],
        ],
    },
    {
        name: 'reads string import names',
        input: [
            'import { "Canvas" as C, "CratisComponentsProvider" as P } from \'@cratis/components\';',
            '',
        ],
        output: [
            "import { CratisComponentsProvider as P } from '@cratis/components';",
            "import * as C from '@cratis/components/Canvas';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'refuses a default import',
        input: [
            "import Components from '@cratis/components';",
            '',
        ],
        diagnostics: [
            [1, 1, "Default import of '@cratis/components' cannot be auto-migrated: the package has no default export. Replace it with the subpath import(s) it actually needs."],
        ],
    },
    {
        name: 'refuses a default import combined with named bindings',
        input: [
            "import Components, { Canvas } from '@cratis/components';",
            '',
        ],
        diagnostics: [
            [1, 1, "Default import of '@cratis/components' cannot be auto-migrated: the package has no default export. Replace it with the subpath import(s) it actually needs."],
        ],
    },
    {
        name: 'refuses a namespace import',
        input: [
            '',
            '   ',
            "    import * as Components from '@cratis/components';",
            '',
        ],
        diagnostics: [
            [3, 5, "Namespace import of '@cratis/components' cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the import alone. Replace it with the specific namespace subpath import(s) it needs."],
        ],
    },
    {
        name: 'refuses a default import combined with a namespace import',
        input: [
            "import Components, * as All from '@cratis/components';",
            '',
        ],
        diagnostics: [
            [1, 1, "Default import of '@cratis/components' cannot be auto-migrated: the package has no default export. Replace it with the subpath import(s) it actually needs."],
        ],
    },
    {
        name: 'refuses a side-effect-only import',
        input: [
            "import '@cratis/components';",
            '',
        ],
        diagnostics: [
            [1, 1, "Side-effect-only import of '@cratis/components' cannot be auto-migrated: there is no named binding to infer a subpath from. Import the specific subpath directly, or remove the import if it has no effect."],
        ],
    },
    {
        name: 'refuses a type-only default import',
        input: [
            "import type Components from '@cratis/components';",
            '',
        ],
        diagnostics: [
            [1, 1, "Default import of '@cratis/components' cannot be auto-migrated: the package has no default export. Replace it with the subpath import(s) it actually needs."],
        ],
    },
    {
        name: 'rewrites a double-quoted specifier and a missing semicolon',
        input: [
            'import { Canvas } from "@cratis/components"',
            'import { Dialogs } from "@cratis/components"; // trailing',
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "import * as Dialogs from '@cratis/components/Dialogs'; // trailing",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'keeps import attributes on a rewritten import',
        input: [
            "import { Canvas } from '@cratis/components' with { type: 'module' };",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas' with { type: 'module' };",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'keeps the legacy assert form of import attributes on every split import',
        input: [
            "import { CratisComponentsProvider, Canvas, Dialogs } from '@cratis/components' assert { type: 'json' };",
            '',
        ],
        output: [
            "import { CratisComponentsProvider } from '@cratis/components' assert { type: 'json' };",
            "import * as Canvas from '@cratis/components/Canvas' assert { type: 'json' };",
            "import * as Dialogs from '@cratis/components/Dialogs' assert { type: 'json' };",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'keeps export attributes on a rewritten re-export',
        input: [
            "export { Canvas } from '@cratis/components' with { type: 'module' };",
            '',
        ],
        output: [
            "export * as Canvas from '@cratis/components/Canvas' with { type: 'module' };",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'drops comments inside a rewritten import but keeps surrounding comments',
        input: [
            '/* header */',
            'import {',
            '    Canvas, // the canvas',
            '    /* setup */ CratisComponentsProvider,',
            "} from '@cratis/components';",
            '/* footer */',
            '',
        ],
        output: [
            '/* header */',
            "import { CratisComponentsProvider } from '@cratis/components';",
            "import * as Canvas from '@cratis/components/Canvas';",
            '/* footer */',
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'rewrites every root import in a file independently',
        input: [
            "import { Canvas } from '@cratis/components';",
            "import { Other } from 'other';",
            "import { CratisComponentsProvider } from '@cratis/components';",
            "import { Dialogs, Toolbar } from '@cratis/components';",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "import { Other } from 'other';",
            "import { CratisComponentsProvider } from '@cratis/components';",
            "import * as Dialogs from '@cratis/components/Dialogs';",
            "import * as Toolbar from '@cratis/components/Toolbar';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'rewrites an import inside a module declaration',
        input: [
            "declare module 'augment' {",
            "    import { Canvas } from '@cratis/components';",
            '}',
            '',
        ],
        output: [
            "declare module 'augment' {",
            "    import * as Canvas from '@cratis/components/Canvas';",
            '}',
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'ignores subpath and prefix-sharing packages',
        input: [
            "import { Canvas } from '@cratis/components/Canvas';",
            "import { Canvas as C } from '@cratis/components-extra';",
            "import * as X from '@cratis/components/Common';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'ignores the default package when a custom package is configured',
        options: { packageName: '@example/ui' },
        input: [
            "import { Canvas } from '@cratis/components';",
            "import { Dialogs } from '@example/ui';",
            "import * as X from '@example/ui';",
            '',
        ],
        output: [
            "import { Canvas } from '@cratis/components';",
            "import * as Dialogs from '@example/ui/Dialogs';",
            "import * as X from '@example/ui';",
            '',
        ],
        diagnostics: [
            [3, 1, "Namespace import of '@example/ui' cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the import alone. Replace it with the specific namespace subpath import(s) it needs."],
        ],
    },
    {
        name: 'rewrites a named re-export',
        input: [
            "export { Canvas } from '@cratis/components';",
            '',
        ],
        output: [
            "export * as Canvas from '@cratis/components/Canvas';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'rewrites a re-export with aliases, type modifiers and setup symbols',
        input: [
            "export { Canvas as C, type Dialogs, CratisComponentsProvider as Provider, type CratisComponentsConfig } from '@cratis/components';",
            '',
        ],
        output: [
            "export { CratisComponentsProvider as Provider, type CratisComponentsConfig } from '@cratis/components';",
            "export * as C from '@cratis/components/Canvas';",
            "export type * as Dialogs from '@cratis/components/Dialogs';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'rewrites a type-only re-export',
        input: [
            "export type { Canvas, CratisComponentsConfig, type Toolbar } from '@cratis/components';",
            '',
        ],
        output: [
            "export type { CratisComponentsConfig } from '@cratis/components';",
            "export type * as Canvas from '@cratis/components/Canvas';",
            "export type * as Toolbar from '@cratis/components/Toolbar';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'preserves quoted re-export names',
        input: [
            'export { Canvas as "C", "Dialogs" as D, "useCratisIcon", "cratisDefaults" as "defaults", Toolbar as "Toolbar" } from \'@cratis/components\';',
            '',
        ],
        output: [
            'export { "useCratisIcon", "cratisDefaults" as "defaults" } from \'@cratis/components\';',
            'export * as "C" from \'@cratis/components/Canvas\';',
            "export * as D from '@cratis/components/Dialogs';",
            'export * as "Toolbar" from \'@cratis/components/Toolbar\';',
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'leaves a re-export of only setup symbols untouched',
        input: [
            'export { CratisComponentsProvider, "useCratisIcon" as icon } from \'@cratis/components\';',
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'leaves an empty re-export untouched',
        input: [
            "export {} from '@cratis/components';",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'refuses an unknown or removed re-export symbol',
        input: [
            'export { Canvas, default, Compatibility as C, "Nope" } from \'@cratis/components\';',
            '',
        ],
        diagnostics: [
            [1, 18, "'default' is not a recognized '@cratis/components' root export (neither an approved setup symbol nor a known namespace). Leaving this re-export untouched — add 'default' to the migration map, or migrate it by hand."],
            [1, 27, "'Compatibility' was a Components 3 PrimeReact compatibility export and has no Components 4 subpath. Leaving this re-export untouched — migrate renderer slots to typed Cratis parts and remove the compatibility export manually."],
            [1, 47, "'Nope' is not a recognized '@cratis/components' root export (neither an approved setup symbol nor a known namespace). Leaving this re-export untouched — add 'Nope' to the migration map, or migrate it by hand."],
        ],
    },
    {
        name: 'refuses wildcard and namespace re-exports',
        input: [
            "export * from '@cratis/components';",
            "export * as Components from '@cratis/components';",
            "export type * from '@cratis/components';",
            '',
        ],
        diagnostics: [
            [1, 1, 'A wildcard \'re-export … from "@cratis/components"\' cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the re-export alone. Replace it with explicit subpath re-export(s).'],
            [2, 1, 'A wildcard \'re-export … from "@cratis/components"\' cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the re-export alone. Replace it with explicit subpath re-export(s).'],
            [3, 1, 'A wildcard \'re-export … from "@cratis/components"\' cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the re-export alone. Replace it with explicit subpath re-export(s).'],
        ],
    },
    {
        name: 'ignores a local export without a module specifier',
        input: [
            'const Canvas = 1;',
            'export { Canvas };',
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'rewrites a re-export inside a module declaration',
        input: [
            "declare module 'augment' {",
            "    export { Canvas } from '@cratis/components';",
            '}',
            '',
        ],
        output: [
            "declare module 'augment' {",
            "    export * as Canvas from '@cratis/components/Canvas';",
            '}',
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'refuses an import assignment of the package',
        input: [
            "import Components = require('@cratis/components');",
            "export import Again = require('@cratis/components');",
            '',
        ],
        diagnostics: [
            [1, 1, "Import-assignment of '@cratis/components' ('import Components = require(...)') cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the import alone. Replace it with the specific namespace subpath import(s) it needs."],
            [2, 1, "Import-assignment of '@cratis/components' ('import Again = require(...)') cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the import alone. Replace it with the specific namespace subpath import(s) it needs."],
        ],
    },
    {
        name: 'ignores other import assignments',
        input: [
            "import Other = require('other');",
            'import Alias = Name.Space;',
            "import Sub = require('@cratis/components/Canvas');",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'refuses dynamic imports and require calls',
        input: [
            "const a = import('@cratis/components');",
            'const b = require("@cratis/components");',
            "async function load() { return (await import('@cratis/components')).Canvas; }",
            '',
        ],
        diagnostics: [
            [1, 11, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [2, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [3, 39, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'ignores non-literal, extra and member calls',
        input: [
            'const a = require(`@cratis/components`);',
            'const b = require(name);',
            'const c = require();',
            "const d = module.require('@cratis/components');",
            "const e = load('@cratis/components');",
            'const f = import(`@cratis/components`);',
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'reports a require call with extra arguments and nested calls',
        input: [
            "require('@cratis/components', options);",
            "wrap(require('@cratis/components'));",
            "require(require('@cratis/components'));",
            '',
        ],
        diagnostics: [
            [1, 1, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [2, 6, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [3, 9, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'reports calls inside rewritten files alongside edits',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const lazy = () => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const lazy = () => import('@cratis/components');",
            '',
        ],
        diagnostics: [
            [2, 20, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'reports a require of a custom package',
        options: { packageName: '@example/ui' },
        input: [
            "const a = require('@example/ui');",
            "const b = require('@cratis/components');",
            '',
        ],
        diagnostics: [
            [1, 11, "A CommonJS 'require(...)' of '@example/ui' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'selects the grammar for View.ts',
        fileName: 'View.ts',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
            [2, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [3, 19, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [4, 29, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'selects the grammar for View.tsx',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
            [2, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'selects the grammar for View.js',
        fileName: 'View.js',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'selects the grammar for View.jsx',
        fileName: 'View.jsx',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'selects the grammar for View.mjs',
        fileName: 'View.mjs',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'selects the grammar for View.cjs',
        fileName: 'View.cjs',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'selects the grammar for View.mts',
        fileName: 'View.mts',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
            [2, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [3, 19, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [4, 29, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'selects the grammar for View.cts',
        fileName: 'View.cts',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
            [2, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [3, 19, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [4, 29, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'selects the grammar for View.d.ts',
        fileName: 'View.d.ts',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
            [2, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [3, 19, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [4, 29, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'selects the grammar for View',
        fileName: 'View',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
            [2, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [3, 19, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [4, 29, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'selects the grammar for View.TSX',
        fileName: 'View.TSX',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
            [2, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [3, 19, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [4, 29, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'selects the grammar for View.vue',
        fileName: 'View.vue',
        input: [
            "import { Canvas } from '@cratis/components';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        output: [
            "import * as Canvas from '@cratis/components/Canvas';",
            "const z = require<Module>('@cratis/components');",
            "const x = <Canvas>require('@cratis/components');",
            "const y = <T,>(value: T) => import('@cratis/components');",
            '',
        ],
        diagnostics: [
            [2, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [3, 19, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [4, 29, "A dynamic 'import(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
        ],
    },
    {
        name: 'reports diagnostics in source order across kinds',
        input: [
            "import Components from '@cratis/components';",
            "export * from '@cratis/components';",
            "const a = require('@cratis/components');",
            "import { Nope } from '@cratis/components';",
            "import X = require('@cratis/components');",
            '',
        ],
        diagnostics: [
            [1, 1, "Default import of '@cratis/components' cannot be auto-migrated: the package has no default export. Replace it with the subpath import(s) it actually needs."],
            [2, 1, 'A wildcard \'re-export … from "@cratis/components"\' cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the re-export alone. Replace it with explicit subpath re-export(s).'],
            [3, 11, "A CommonJS 'require(...)' of '@cratis/components' cannot be auto-migrated: this codemod only rewrites static 'import' declarations. Replace it with the specific subpath import(s) it needs."],
            [4, 10, "'Nope' is not a recognized '@cratis/components' root export (neither an approved setup symbol nor a known namespace). Leaving this import untouched — add 'Nope' to the migration map, or migrate it by hand."],
            [5, 1, "Import-assignment of '@cratis/components' ('import X = require(...)') cannot be auto-migrated: which subpath each later member access belongs to cannot be inferred from the import alone. Replace it with the specific namespace subpath import(s) it needs."],
        ],
    },
    {
        name: 'handles a file without any package reference',
        input: [
            'export const x = 1;',
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'handles an empty file',
        input: [
            '',
        ],
        diagnostics: [
        ],
    },
    {
        name: 'handles CRLF line endings',
        input: [
            'import { Canvas } from \'@cratis/components\';\r',
            'import Components from \'@cratis/components\';\r',
            '',
        ],
        output: [
            'import * as Canvas from \'@cratis/components/Canvas\';\r',
            'import Components from \'@cratis/components\';\r',
            '',
        ],
        diagnostics: [
            [2, 1, "Default import of '@cratis/components' cannot be auto-migrated: the package has no default export. Replace it with the subpath import(s) it actually needs."],
        ],
    },
];

describe('root namespace import transform output', () => {
    it.each(cases)('$name', ({ fileName = 'View.tsx', options, input, output, diagnostics }) => {
        const source = input.join('\n');

        const result = transformSource(fileName, source, options);

        expect(result).toEqual({
            text: output ? output.join('\n') : source,
            changed: Boolean(output),
            diagnostics: diagnostics.map(([line, column, message]) => ({
                file: fileName,
                line,
                column,
                message,
            })),
        });
    });

    it.each(cases.filter(({ output }) => output))('is idempotent: $name', ({ fileName = 'View.tsx', options, output }) => {
        const migrated = output.join('\n');

        const result = transformSource(fileName, migrated, options);

        expect(result.changed).toBe(false);
        expect(result.text).toBe(migrated);
    });

    it('rejects an empty configured package name like the CLI does', () => {
        const source = "import { Canvas } from '';\n";

        expect(() => transformSource('View.ts', source, { packageName: '' })).toThrow(
            'packageName requires a package name.',
        );
    });

    it('uses the default package when called without options', () => {
        const source = "import { Canvas } from '@cratis/components';\n";

        expect(transformSource('View.ts', source).text).toBe(
            "import * as Canvas from '@cratis/components/Canvas';\n",
        );
        expect(transformSource('View.ts', source, { packageName: undefined }).changed).toBe(true);
    });
});
