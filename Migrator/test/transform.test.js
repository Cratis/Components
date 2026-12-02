// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { transformSource } from '../lib/transform.js';
import {
    approvedRootSymbols as codemodApprovedRootSymbols,
    namespaceSubpaths as codemodNamespaceSubpaths,
    removedRootSymbols as codemodRemovedRootSymbols,
} from '../lib/namespaceMap.js';
import {
    approvedRootSymbols as eslintApprovedRootSymbols,
    namespaceSubpaths as eslintNamespaceSubpaths,
    removedRootSymbols as eslintRemovedRootSymbols,
} from '../../ESLint/lib/rootNamespaceMap.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(__dirname, 'fixtures');

const readFixture = (name, file) =>
    readFileSync(path.join(fixturesDir, name, file), 'utf8');

// Fixtures where the codemod is expected to rewrite input.ts into expected.ts.
const supportedCases = [
    'value-import',
    'type-import',
    'alias-import',
    'mixed-import',
    'multiple-namespaces',
    'command-stepper-alias',
    'export-value',
    'export-alias',
    'export-type',
    'export-mixed',
    'export-multiple-namespaces',
    'export-command-stepper-alias',
];

// Fixtures where the codemod must leave the file completely untouched: either because it
// is already migrated / already narrow, or because the case is deliberately unsupported and
// reported rather than guessed at.
const unchangedCases = [
    'already-migrated',
    'narrow-subpath-untouched',
    'unsupported-namespace-import',
    'unsupported-default-import',
    'unsupported-dynamic-import',
    'unsupported-import-equals',
    'unsupported-require',
    'unsupported-unknown-symbol',
    'unsupported-side-effect-only',
    'unsupported-export',
    'unsupported-export-namespace',
    'unsupported-export-unknown-symbol',
];

const unsupportedCases = new Set([
    'unsupported-namespace-import',
    'unsupported-default-import',
    'unsupported-dynamic-import',
    'unsupported-import-equals',
    'unsupported-require',
    'unsupported-unknown-symbol',
    'unsupported-side-effect-only',
    'unsupported-export',
    'unsupported-export-namespace',
    'unsupported-export-unknown-symbol',
]);

describe('root namespace maps', () => {
    it('should keep the codemod and ESLint namespace maps identical', () => {
        expect(codemodNamespaceSubpaths).toEqual(eslintNamespaceSubpaths);
    });

    it('should keep the codemod and ESLint setup allowlists identical', () => {
        expect([...codemodApprovedRootSymbols].sort()).toEqual(
            [...eslintApprovedRootSymbols].sort(),
        );
    });

    it('should keep the codemod and ESLint removed-root sets identical', () => {
        expect([...codemodRemovedRootSymbols].sort()).toEqual(
            [...eslintRemovedRootSymbols].sort(),
        );
    });

    it('should account for every Components 3.6 root namespace', () => {
        const components36Namespaces = [
            'Canvas',
            'Chat',
            'CommandDialog',
            'CommandStepper',
            'CommandForm',
            'Common',
            'Compatibility',
            'DataPage',
            'DataTables',
            'Dialogs',
            'Display',
            'Dropdown',
            'Filter',
            'Notifications',
            'ObjectContentEditor',
            'ObjectNavigationalBar',
            'PivotViewer',
            'SchemaEditor',
            'TimeMachine',
            'Toolbar',
            'Types',
        ];
        const accounted = [
            ...Object.keys(codemodNamespaceSubpaths),
            ...components36Namespaces.filter((name) =>
                codemodRemovedRootSymbols.has(name),
            ),
        ];

        expect(accounted.sort()).toEqual(components36Namespaces.sort());
    });

    it('should account for every removed Components 3.6 direct compatibility export', () => {
        expect([...codemodRemovedRootSymbols].sort()).toEqual(
            [
                'Compatibility',
                'PrimeReact11PassThroughComponent',
                'assertPrimeReact11PassThroughCompatibility',
                'components3PrimeReact11PassThroughContract',
                'primeReact11PassThroughSentinelAttribute',
                'primeReact11PassThroughSentinelPreset',
            ].sort(),
        );
    });

    it('should map every namespace to a subpath the package actually exports', () => {
        const pkg = JSON.parse(
            readFileSync(
                path.join(__dirname, '..', '..', 'Source', 'package.json'),
                'utf8',
            ),
        );
        const exportKeys = new Set(Object.keys(pkg.exports ?? {}));

        for (const [namespace, subpath] of Object.entries(codemodNamespaceSubpaths)) {
            expect(exportKeys.has(`./${subpath}`), `${namespace} -> ./${subpath}`).toBe(
                true,
            );
        }
    });

    it('should account for every explicit package subpath in the migration contract', () => {
        const pkg = JSON.parse(
            readFileSync(
                path.join(__dirname, '..', '..', 'Source', 'package.json'),
                'utf8',
            ),
        );
        const migrationTargets = new Set(
            Object.values(codemodNamespaceSubpaths).map((subpath) => `./${subpath}`),
        );
        const intentionallyUnmapped = new Set([
            '.',
            './package.json',
            './compat-manifest.json',
            './styles',
            './tokens',
            './theme',
            // New Components 4 adapter-author contracts and their static metadata schema.
            './renderer',
            './renderer/builtin',
            './schemas/ui-adapter.schema.json',
            // The historical namespace represented the complete CommandDialog module.
            './CommandStepper',
            // Nested refinement of the historical CommandForm namespace.
            './CommandForm/fields',
            // Added after Components 4.0 and never a Components 3 root namespace, so no Components 3
            // import can name it and the codemod has nothing to rewrite.
            './ConfigurationEditor',
            './IconPicker',
            './MarkdownEditor',
            './FloatingToolbar',
            './Menu',
            './ComponentPicker',
            './Formatting',
            './Localization',
            // Per-area CSS entry points (feat/per-area-stylesheets): side-effect stylesheet
            // imports, not symbol imports, so the codemod has nothing to rewrite for them —
            // same as the pre-existing aggregate './styles' above.
            './Canvas/styles',
            './Chat/styles',
            './CommandDialog/styles',
            './CommandStepper/styles',
            './CommandForm/styles',
            './CommandForm/fields/styles',
            './Common/styles',
            './ConfigurationEditor/styles',
            './DataPage/styles',
            './DataTables/styles',
            './Dialogs/styles',
            './Display/styles',
            './Dropdown/styles',
            './Filter/styles',
            './FloatingToolbar/styles',
            './IconPicker/styles',
            './Localization/styles',
            './MarkdownEditor/styles',
            './Menu/styles',
            './Notifications/styles',
            './ObjectContentEditor/styles',
            './ObjectNavigationalBar/styles',
            './PivotViewer/styles',
            './renderer/builtin/styles',
            './SchemaEditor/styles',
            './TimeMachine/styles',
            './Toolbar/styles',
            './styles/base',
            // New stylesheet-only Designsystemet token bridge; never a Components 3 namespace and
            // not a symbol import, so the codemod has nothing to rewrite.
            './themes/designsystemet',
        ]);
        const unaccounted = Object.keys(pkg.exports ?? {}).filter(
            (subpath) =>
                !migrationTargets.has(subpath) && !intentionallyUnmapped.has(subpath),
        );

        expect(unaccounted).toEqual([]);
    });

    it('should match every supported export form at the setup-only package root', () => {
        const rootIndex = readFileSync(
            path.join(__dirname, '..', '..', 'Source', 'index.ts'),
            'utf8',
        );
        const sourceFile = ts.createSourceFile(
            'Source/index.ts',
            rootIndex,
            ts.ScriptTarget.Latest,
            true,
            ts.ScriptKind.TS,
        );
        const exportedNames = [];
        const unsupportedForms = [];

        for (const statement of sourceFile.statements) {
            if (ts.isExportDeclaration(statement)) {
                if (!statement.exportClause) {
                    unsupportedForms.push('export * from');
                } else if (ts.isNamespaceExport(statement.exportClause)) {
                    unsupportedForms.push(
                        `export * as ${statement.exportClause.name.text} from`,
                    );
                } else {
                    exportedNames.push(
                        ...statement.exportClause.elements.map(
                            (element) => element.name.text,
                        ),
                    );
                }
                continue;
            }
            if (ts.isExportAssignment(statement)) {
                unsupportedForms.push(
                    statement.isExportEquals ? 'export =' : 'export default',
                );
                continue;
            }

            const modifiers = ts.canHaveModifiers(statement)
                ? (ts.getModifiers(statement) ?? [])
                : [];
            if (
                !modifiers.some(
                    (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
                )
            ) {
                continue;
            }
            if (
                modifiers.some(
                    (modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword,
                )
            ) {
                unsupportedForms.push('export default declaration');
                continue;
            }
            if (ts.isVariableStatement(statement)) {
                for (const declaration of statement.declarationList.declarations) {
                    if (ts.isIdentifier(declaration.name)) {
                        exportedNames.push(declaration.name.text);
                    } else {
                        unsupportedForms.push('export destructured variable');
                    }
                }
                continue;
            }
            if (
                'name' in statement &&
                statement.name &&
                ts.isIdentifier(statement.name)
            ) {
                exportedNames.push(statement.name.text);
            } else {
                unsupportedForms.push(ts.SyntaxKind[statement.kind]);
            }
        }

        expect(unsupportedForms).toEqual([]);
        expect(exportedNames.sort()).toEqual([...codemodApprovedRootSymbols].sort());
    });

    it('should keep both migration guides aligned with every namespace and the shipped command', () => {
        const guides = [
            readFileSync(
                path.join(
                    __dirname,
                    '..',
                    '..',
                    'Documentation',
                    'Migration',
                    '3-to-4.md',
                ),
                'utf8',
            ),
            readFileSync(
                path.join(__dirname, '..', '..', 'Source', 'MIGRATION.md'),
                'utf8',
            ),
        ];

        for (const guide of guides) {
            const rootCommand =
                'cratis-components-remove-root-namespace-imports --check path/to/app/src';
            const buttonCommand =
                'cratis-components-button-variant-tone --check path/to/app/src';
            const handlerCommand =
                'cratis-components-change-handler --check path/to/app/src';
            expect(guide).toContain(rootCommand);
            expect(guide).toContain(buttonCommand);
            expect(guide).toContain(handlerCommand);
            expect(guide.indexOf(rootCommand)).toBeLessThan(guide.indexOf(buttonCommand));
            expect(guide.indexOf(buttonCommand)).toBeLessThan(
                guide.indexOf(handlerCommand),
            );
            expect(guide).toContain('Never substitute `latest`');
            expect(guide).toContain('TODO(cratis-codemod)');
            expect(guide).not.toContain('<paths...>');
            expect(guide).toContain('| `Compatibility`');
            expect(guide.indexOf('Components 3 **source** window')).toBeLessThan(
                guide.indexOf('Components 4 **target**'),
            );
            for (const namespace of Object.keys(codemodNamespaceSubpaths)) {
                expect(guide).toContain(`| \`${namespace}\``);
            }
        }
    });
});

describe('transformSource — fixture coverage', () => {
    it('covers every fixture directory with a supported or unchanged expectation', () => {
        const allFixtureDirs = readdirSync(fixturesDir, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name);
        const covered = new Set([...supportedCases, ...unchangedCases]);

        expect(new Set(allFixtureDirs)).toEqual(covered);
    });

    for (const name of supportedCases) {
        it(`rewrites '${name}' to its expected output and reports no diagnostics`, () => {
            const input = readFixture(name, 'input.ts');
            const expected = readFixture(name, 'expected.ts');

            const result = transformSource(`${name}/input.ts`, input);

            expect(result.text).toBe(expected);
            expect(result.changed).toBe(true);
            expect(result.diagnostics).toEqual([]);
        });
    }

    for (const name of unchangedCases) {
        it(`leaves '${name}' completely unchanged`, () => {
            const input = readFixture(name, 'input.ts');
            const expected = readFixture(name, 'expected.ts');
            expect(expected).toBe(input); // fixture sanity: expected.ts must equal input.ts here

            const result = transformSource(`${name}/input.ts`, input);

            expect(result.text).toBe(input);
            expect(result.changed).toBe(false);
        });
    }

    for (const name of unsupportedCases) {
        it(`reports at least one diagnostic for '${name}'`, () => {
            const input = readFixture(name, 'input.ts');
            const result = transformSource(`${name}/input.ts`, input);

            expect(result.diagnostics.length).toBeGreaterThan(0);
            for (const diagnostic of result.diagnostics) {
                expect(diagnostic.file).toBe(`${name}/input.ts`);
                expect(diagnostic.line).toBeGreaterThan(0);
                expect(diagnostic.column).toBeGreaterThan(0);
                expect(diagnostic.message.length).toBeGreaterThan(0);
            }
        });
    }

    it('reports no diagnostics for already-migrated or narrow-subpath-only files', () => {
        for (const name of ['already-migrated', 'narrow-subpath-untouched']) {
            const input = readFixture(name, 'input.ts');
            const result = transformSource(`${name}/input.ts`, input);
            expect(result.diagnostics).toEqual([]);
        }
    });

    it('is idempotent: re-running on its own output for every supported fixture changes nothing further', () => {
        for (const name of supportedCases) {
            const expected = readFixture(name, 'expected.ts');
            const second = transformSource(`${name}/expected.ts`, expected);

            expect(second.text).toBe(expected);
            expect(second.changed).toBe(false);
            expect(second.diagnostics).toEqual([]);
        }
    });

    it('is idempotent: re-running twice in a row on a fresh input converges to the same fixed point', () => {
        const input = readFixture('mixed-import', 'input.ts');
        const first = transformSource('mixed-import/input.ts', input);
        const second = transformSource('mixed-import/input.ts', first.text);
        const third = transformSource('mixed-import/input.ts', second.text);

        expect(second.text).toBe(first.text);
        expect(second.changed).toBe(false);
        expect(third.text).toBe(first.text);
    });
});

describe('transformSource — targeted behavior', () => {
    it('preserves an unrelated existing subpath import untouched alongside a rewritten root import', () => {
        const input = [
            "import { Dialog } from '@cratis/components/Dialogs';",
            "import { Canvas } from '@cratis/components';",
            '',
            'export const dialog = Dialog;',
            'export const shapes = Canvas;',
            '',
        ].join('\n');

        const result = transformSource('file.ts', input);

        expect(result.text).toBe(
            [
                "import { Dialog } from '@cratis/components/Dialogs';",
                "import * as Canvas from '@cratis/components/Canvas';",
                '',
                'export const dialog = Dialog;',
                'export const shapes = Canvas;',
                '',
            ].join('\n'),
        );
        expect(result.changed).toBe(true);
    });

    it('respects a custom package name and ignores the default package name', () => {
        const input =
            "import { Canvas } from '@acme/ui';\nimport { Canvas as C2 } from '@cratis/components';\n";

        const result = transformSource('file.ts', input, { packageName: '@acme/ui' });

        expect(result.text).toBe(
            "import * as Canvas from '@acme/ui/Canvas';\nimport { Canvas as C2 } from '@cratis/components';\n",
        );
    });

    it('leaves a package name that merely shares a prefix untouched', () => {
        const input = "import { Canvas } from '@cratis/components-extra';\n";

        const result = transformSource('file.ts', input);

        expect(result.text).toBe(input);
        expect(result.changed).toBe(false);
        expect(result.diagnostics).toEqual([]);
    });

    it('does not report or change a file with no @cratis/components import at all', () => {
        const input = "import { useState } from 'react';\nexport const x = useState;\n";

        const result = transformSource('file.tsx', input);

        expect(result.text).toBe(input);
        expect(result.changed).toBe(false);
        expect(result.diagnostics).toEqual([]);
    });

    it('leaves the whole statement untouched when one specifier is unrecognized, even with a recognized namespace alongside it', () => {
        const input = "import { Canvas, Button } from '@cratis/components';\n";

        const result = transformSource('file.ts', input);

        expect(result.text).toBe(input);
        expect(result.changed).toBe(false);
        expect(result.diagnostics).toHaveLength(1);
        expect(result.diagnostics[0].message).toContain("'Button'");
    });

    it('rewrites an import and a named re-export of the root package in the same file independently', () => {
        const input = [
            "import { Canvas } from '@cratis/components';",
            "export { Common } from '@cratis/components';",
            '',
            'export const shapes = Canvas;',
            '',
        ].join('\n');

        const result = transformSource('file.ts', input);

        expect(result.text).toBe(
            [
                "import * as Canvas from '@cratis/components/Canvas';",
                "export * as Common from '@cratis/components/Common';",
                '',
                'export const shapes = Canvas;',
                '',
            ].join('\n'),
        );
        expect(result.changed).toBe(true);
        expect(result.diagnostics).toEqual([]);
    });

    it('preserves quoted export aliases when splitting a root re-export', () => {
        const input = `export { CratisComponentsProvider as "example-provider", Canvas as 'example-canvas' } from '@cratis/components';\n`;

        const result = transformSource('file.ts', input);

        expect(result.text).toBe([
            `export { CratisComponentsProvider as "example-provider" } from '@cratis/components';`,
            `export * as 'example-canvas' from '@cratis/components/Canvas';`,
            '',
        ].join('\n'));
        expect(result.diagnostics).toEqual([]);
        expect(ts.createSourceFile('file.ts', result.text, ts.ScriptTarget.Latest).parseDiagnostics).toEqual([]);
    });

    it('leaves the whole re-export statement untouched when one specifier is unrecognized, even with a recognized namespace alongside it', () => {
        const input = "export { Canvas, Button } from '@cratis/components';\n";

        const result = transformSource('file.ts', input);

        expect(result.text).toBe(input);
        expect(result.changed).toBe(false);
        expect(result.diagnostics).toHaveLength(1);
        expect(result.diagnostics[0].message).toContain("'Button'");
    });

    it('reports a namespace re-export of the whole package as unsupported, distinct from a named re-export', () => {
        const input = "export * as Components from '@cratis/components';\n";

        const result = transformSource('file.ts', input);

        expect(result.text).toBe(input);
        expect(result.changed).toBe(false);
        expect(result.diagnostics).toHaveLength(1);
        expect(result.diagnostics[0].message).toContain('wildcard');
    });

    it.each([
        "import { Compatibility as PrimeCompatibility } from '@cratis/components';\n",
        "import type { PrimeReact11PassThroughComponent } from '@cratis/components';\n",
        "import { Canvas, Compatibility } from '@cratis/components';\n",
        "export { assertPrimeReact11PassThroughCompatibility } from '@cratis/components';\n",
        "export { Chat, primeReact11PassThroughSentinelPreset } from '@cratis/components';\n",
    ])('refuses a known removed Components 3 compatibility root export', (input) => {
        const result = transformSource('file.ts', input);

        expect(result.text).toBe(input);
        expect(result.changed).toBe(false);
        expect(result.diagnostics).toHaveLength(1);
        expect(result.diagnostics[0].message).toContain(
            'has no Components 4 subpath',
        );
        expect(result.diagnostics[0].message).toContain('typed Cratis parts');
    });
});
