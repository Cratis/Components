// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, expect, it } from 'vitest';
import {
    analyzeKernelBoundary,
    analyzeRendererBoundary,
    rendererBoundaryReport,
} from '../lib/dependency-graph.mjs';

const emptyClosure = { files: [], external: [] };

describe('when reporting boundary violations', () => {
    it('should report a clean kernel closure without violations', () => {
        expect(analyzeKernelBoundary(emptyClosure, emptyClosure)).toEqual({
            runtimeReactDependencies: [],
            declarationReactDependencies: [],
            browserRuntimeEdges: [],
            browserDeclarationEdges: [],
            violations: [],
        });
    });

    it('should sort and deduplicate every kernel finding and report them in a fixed order', () => {
        const runtimeEdges = [
            { file: 'b.js', name: 'window' },
            { file: 'a.js', name: 'window' },
            { file: 'a.js', name: 'document' },
        ];
        const declarationEdges = [
            { file: 'z.d.ts', name: 'Event' },
            { file: 'y.d.ts', name: 'Node' },
        ];

        const result = analyzeKernelBoundary(
            { files: [], external: ['react-dom', 'left-pad', 'react', 'react-dom'] },
            { files: [], external: ['react/jsx-runtime', 'react/jsx-runtime'] },
            runtimeEdges,
            declarationEdges,
        );

        expect(result).toEqual({
            runtimeReactDependencies: ['react', 'react-dom'],
            declarationReactDependencies: ['react/jsx-runtime'],
            browserRuntimeEdges: [
                { file: 'a.js', name: 'document' },
                { file: 'a.js', name: 'window' },
                { file: 'b.js', name: 'window' },
            ],
            browserDeclarationEdges: [
                { file: 'y.d.ts', name: 'Node' },
                { file: 'z.d.ts', name: 'Event' },
            ],
            violations: [
                'runtime closure reaches React dependencies: react, react-dom',
                'declaration closure reaches React dependencies: react/jsx-runtime',
                'runtime closure reaches browser DOM globals: a.js:document, a.js:window, b.js:window',
                'declaration closure reaches browser DOM globals: y.d.ts:Node, z.d.ts:Event',
            ],
        });
        expect(runtimeEdges[0]).toEqual({ file: 'b.js', name: 'window' });
        expect(declarationEdges[0]).toEqual({ file: 'z.d.ts', name: 'Event' });
    });

    it('should sort and deduplicate every renderer finding and report them in a fixed order', () => {
        const result = analyzeRendererBoundary(
            {
                files: [
                    'Dialogs/Dialog.js',
                    'CommonExtra/Thing.js',
                    'Common/Button.js',
                    'Dialogs/Dialog.js',
                ],
                external: ['zeta', 'react', 'alpha', 'zeta'],
            },
            {
                files: [],
                external: ['@primeuix/themes', '@mui/material', '@mui/material', 'react'],
            },
            ['Common', 'Dialogs'],
        );

        expect(result).toEqual({
            runtimeExternalDependencies: ['alpha', 'zeta'],
            runtimeComponentImplementationFiles: [
                'Common/Button.js',
                'Dialogs/Dialog.js',
            ],
            declarationVendorDependencies: ['@mui/material', '@primeuix/themes'],
            violations: [
                'runtime closure reaches external dependencies: alpha, zeta',
                'runtime closure reaches component implementation files: Common/Button.js, Dialogs/Dialog.js',
                'declaration closure reaches renderer-vendor types: @mui/material, @primeuix/themes',
            ],
        });
    });

    it('should report a failed renderer boundary with its findings', () => {
        expect(
            rendererBoundaryReport(
                {
                    runtime: { files: ['renderer/index.js'], external: ['left-pad'] },
                    declarations: emptyClosure,
                },
                ['Common'],
            ),
        ).toEqual({
            status: 'failed',
            reason: '',
            componentImplementationDirectories: ['Common'],
            runtimeExternalDependencies: ['left-pad'],
            runtimeComponentImplementationFiles: [],
            declarationVendorDependencies: [],
            violations: ['runtime closure reaches external dependencies: left-pad'],
        });
    });

    it('should report the complete deferred shape when the renderer export is absent', () => {
        expect(rendererBoundaryReport(undefined, ['Common', 'Dialogs'])).toEqual({
            status: 'deferred',
            reason: "The './renderer' export is not present.",
            componentImplementationDirectories: ['Common', 'Dialogs'],
            runtimeExternalDependencies: [],
            runtimeComponentImplementationFiles: [],
            declarationVendorDependencies: [],
            violations: [],
        });
    });
});
