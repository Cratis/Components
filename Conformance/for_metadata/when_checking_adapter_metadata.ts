// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import sourcePackage from '../../Source/package.json';
import { unstable_defineUiLibrary } from '@cratis/components/renderer';
import { unstable_cratisBuiltIn } from '@cratis/components/renderer/builtin';
import { describe, it } from 'vitest';
import {
    compareMetadata,
    overDeclaredCapabilities,
    validateMetadata,
} from '../src/internal/metadata.js';

const valid = sourcePackage.cratis;

const invalidFixtures: Readonly<Record<string, unknown>> = {
    notAnObject: 'metadata',
    emptyObject: {},
    wrongTypes: { ...valid, displayName: 7, slots: 'all', modes: [] },
    emptyStrings: { ...valid, id: '', displayName: '' },
    duplicateSlots: { ...valid, slots: [...valid.slots, valid.slots[0]] },
    unknownKeys: { ...valid, extra: true, a11y: { ...valid.a11y, undocumented: true } },
    badModes: { ...valid, modes: { 'not.a.slot': 'nope' } },
    badSsr: { ...valid, ssr: 'unknown' },
    badExport: { ...valid, export: 'not-an-export' },
    badCapabilities: { ...valid, capabilities: ['not-a-capability', 7] },
};

describe('when checking adapter metadata', () => {
    it('should accept the built-in metadata', () => {
        expect(validateMetadata(valid)).to.deep.equal([]);
    });

    it('should report every schema problem in a stable order', () => {
        const report = Object.fromEntries(
            Object.entries(invalidFixtures).map(([name, fixture]) => [
                name,
                validateMetadata(fixture),
            ]),
        );

        expect(report).to.deep.equal({
            notAnObject: ['$: expected object, got string'],
            emptyObject: [
                'kind', 'id', 'displayName', 'abi', 'level', 'profile', 'category', 'entry',
                'export', 'slots', 'modes', 'capabilities', 'ssr', 'a11y', 'license', 'upstream',
            ].map((name) => `$: missing required property '${name}'`),
            wrongTypes: [
                '$.displayName: expected string, got integer',
                '$.slots: expected array, got string',
                '$.modes: expected object, got array',
            ],
            emptyStrings: [
                '$.id: must have at least 1 characters',
                '$.id: does not match ^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$',
                '$.displayName: must have at least 1 characters',
            ],
            duplicateSlots: ['$.slots: items must be unique'],
            unknownKeys: [
                "$.a11y: unknown property 'undocumented'",
                "$: unknown property 'extra'",
            ],
            badModes: ['$.modes.not.a.slot: value is outside the declared enum'],
            badSsr: ['$.ssr: value is outside the declared enum'],
            badExport: ['$.export: does not match ^[A-Za-z_$][A-Za-z0-9_$]*$'],
            badCapabilities: [
                '$.capabilities[0]: value is outside the declared enum',
                '$.capabilities[1]: value is outside the declared enum',
            ],
        });
    });

    it('should report every runtime manifest difference', () => {
        const mismatched = {
            ...valid,
            id: 'other',
            displayName: 'Other',
            abi: '1',
            level: 'nope',
            profile: 'other/v1',
            slots: [...valid.slots].slice(1),
            capabilities: ['slot.render'],
            modes: { ...valid.modes, [valid.slots[0]]: 'different' },
        };
        const { [valid.slots[1]]: _dropped, ...fewerModes } = valid.modes as Record<string, string>;

        expect(compareMetadata(valid, unstable_cratisBuiltIn)).to.deep.equal([]);
        expect(compareMetadata(mismatched, unstable_cratisBuiltIn)).to.deep.equal([
            'id differs from runtime manifest',
            'displayName differs from runtime manifest',
            'abi differs from runtime manifest',
            'level differs from runtime manifest',
            'profile differs from runtime manifest',
            'slots differ from runtime profileSlots',
            'capabilities differ from runtime manifest',
            "mode differs for 'common.button'",
        ]);
        expect(
            compareMetadata({ ...valid, modes: fewerModes }, unstable_cratisBuiltIn),
        ).to.deep.equal([
            'mode slots differ from runtime profileSlots',
            `mode differs for '${valid.slots[1]}'`,
        ]);
    });

    it('should report every over-declared capability', () => {
        const dialog = unstable_cratisBuiltIn.slots['dialogs.dialog'];
        if (!dialog) throw new Error('Built-in dialog declaration is missing.');
        const library = unstable_defineUiLibrary({
            id: 'over-declared-fixture',
            displayName: 'Over-declared fixture',
            abi: 1,
            level: 'behavior',
            profile: 'over-declared/v1',
            profileSlots: ['dialogs.dialog'],
            capabilities: [
                'slot.render',
                'focus.trap',
                'selection.multi',
                'datetime.i18n',
                'paging.server',
                'machine.binding',
            ],
            slots: { 'dialogs.dialog': { ...dialog, fidelity: 'unsupported' } },
        });
        expect(overDeclaredCapabilities(unstable_cratisBuiltIn)).to.deep.equal([]);
        expect(overDeclaredCapabilities(library)).to.deep.equal([
            'selection.multi has no supporting slot',
            'datetime.i18n has no supporting slot',
            'paging.server has no evidence family in this 15-slot harness',
            'machine.binding has no evidence family in this 15-slot harness',
            "slot.render over-declared for 'dialogs.dialog'",
        ]);
    });
});
