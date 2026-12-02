// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import React, { act } from 'react';
import { DialogContext, DialogContextContent, DialogResult } from '@cratis/arc.react/dialogs';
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

describe('when confirming while cancellation is still being decided', () => {
    let dialog: DialogInTheDom;
    let decideCancellation!: (close: boolean) => void;
    const closeDialog = vi.fn();

    beforeEach(async () => {
        closeDialog.mockReset();
        execute.mockReset().mockResolvedValue({ isSuccess: true, response: {} });
        dialog = await render(
            <DialogContext.Provider value={new DialogContextContent({}, closeDialog)}>
                <CommandDialog<SampleCommand> command={SampleCommand} title='Example'
                    onCancel={() => new Promise<boolean>((resolve) => { decideCancellation = resolve; })} />
            </DialogContext.Provider>,
        );
        await click('Cancel');
        await click('Ok');
        await act(async () => decideCancellation(true));
    });
    afterEach(async () => unmount(dialog));

    it('should not execute the command', () => { execute.mock.calls.length.should.equal(0); });
    it('should close once, as cancelled', () => { closeDialog.mock.calls.map(call => call[0]).should.deep.equal([DialogResult.Cancelled]); });
});
