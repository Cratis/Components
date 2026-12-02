// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import React, { act } from 'react';
import { DialogContext, DialogContextContent } from '@cratis/arc.react/dialogs';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { render, click, unmount, type DialogInTheDom } from '../../Dialogs/for_Dialog/given/a_dialog_in_the_dom';
import { CommandDialog } from '../CommandDialog';

const execute = vi.hoisted(() => vi.fn());
vi.mock('@cratis/arc.react/commands', () => {
    const command = { name: 'Example', execute };
    const context = { isValid: true, setCommandValues: () => undefined, setCommandResult: () => undefined };
    return {
        CommandForm: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
        useCommandFormContext: () => context,
        useCommandInstance: () => command,
        CommandFormFieldWrapper: () => null,
    };
});
class SampleCommand { name = 'Example'; }

describe('when an earlier opening succeeds after the dialog was hidden and shown again without an opening token', () => {
    let dialog: DialogInTheDom;
    let succeed!: (result: object) => void;
    const closeDialog = vi.fn();
    const context = new DialogContextContent({}, closeDialog);
    const opening = (visible: boolean) => (
        <DialogContext.Provider value={context}>
            <CommandDialog<SampleCommand> command={SampleCommand} title='Example' visible={visible} />
        </DialogContext.Provider>
    );

    beforeEach(async () => {
        closeDialog.mockReset();
        execute.mockReset().mockImplementation(() => new Promise((resolve) => { succeed = resolve; }));
        dialog = await render(opening(true));
        await click('Ok');
        await act(async () => dialog.root.render(opening(false)));
        await act(async () => dialog.root.render(opening(true)));
        await act(async () => succeed({ isSuccess: true, response: {} }));
    });
    afterEach(async () => unmount(dialog));

    it('should not close the newer opening', () => { closeDialog.mock.calls.length.should.equal(0); });
});
