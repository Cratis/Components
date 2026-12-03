// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createCatalogRegistry } from '@cratis/arc/localization/catalog';
import { expect } from 'chai';
import { afterEach, describe, it, vi } from 'vitest';
import {
    click,
    initialFocusSettled,
    liveRegionText,
    refusalAnnounced,
    render,
    unmount,
    type DialogInTheDom,
} from '../../../Dialogs/for_Dialog/given/a_dialog_in_the_dom';
import { CratisComponentsProvider } from '../../../Common/CratisComponentsProvider';
import { CommandDialog } from '../../CommandDialog';
import { Fields, refusal, TestCommand } from './given/a_command_refused_by_validation';

vi.mock('@cratis/arc.react/dialogs', async () => (await import('./given/a_command_refused_by_validation')).dialogs);
vi.mock('@cratis/arc.react/commands', async () => (await import('./given/a_command_refused_by_validation')).commands);

const registry = createCatalogRegistry({ default: 'en', catalog: [{ fr: () => ({
    'components.command.validationAnnouncement': '{count, plural, one {Un problème : {firstMessage}} other {{count} problèmes. Premier : {firstMessage}}}',
}) }] });

describe('when submit is blocked by validation and a catalog is configured', () => {
    let dialog: DialogInTheDom;

    afterEach(async () => unmount(dialog));

    it.each([
        { count: 1, expected: 'Un problème : {Name} is required' },
        { count: 2, expected: '2 problèmes. Premier : {Name} is required' },
    ])('should announce $count problems without reinterpreting the validation message', async ({ count, expected }) => {
        const catalog = await registry.load('fr');
        refusal.validationResults = Array.from({ length: count }, () => ({ message: '{Name} is required', members: ['name'] }));
        dialog = await render(
            <CratisComponentsProvider value={{ locale: 'fr', catalog }}>
                <CommandDialog<TestCommand> command={TestCommand} title='Update user'><Fields /></CommandDialog>
            </CratisComponentsProvider>,
            'button:Ok',
        );
        await initialFocusSettled();
        await click('Ok');
        await refusalAnnounced();
        expect(liveRegionText()).to.equal(expected);
    });
});
