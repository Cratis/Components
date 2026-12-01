// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import React, { act } from 'react';
import { DialogResult, useDialog, useDialogContext } from '@cratis/arc.react/dialogs';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { render, click, unmount, type DialogInTheDom } from '../../Dialogs/for_Dialog/given/a_dialog_in_the_dom';
import { CommandDialog } from '../CommandDialog';

type Result = { isSuccess: boolean; response: object };
const execution = vi.hoisted(() => ({ run: (): Promise<Result> => Promise.resolve({ isSuccess: true, response: {} }) }));
vi.mock('@cratis/arc.react/commands', () => {
    const command = { name: 'Example', execute: () => execution.run() };
    const context = { isValid: true, setCommandValues: () => undefined, setCommandResult: () => undefined };
    return {
        CommandForm: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
        useCommandFormContext: () => context,
        useCommandInstance: () => command,
        CommandFormFieldWrapper: () => null,
    };
});
class SampleCommand { name = 'Example'; }

const host = {
    show: undefined as unknown as () => Promise<unknown>,
    closesOnSuccess: false,
    newerOpeningEnded: false,
};
const reopen = () => { void host.show().then(() => { host.newerOpeningEnded = true; }); };

const SampleDialog = () => {
    const { closeDialog } = useDialogContext();
    return (
        <CommandDialog<SampleCommand> command={SampleCommand} title='Example'
            onSuccess={() => { if (host.closesOnSuccess) closeDialog(DialogResult.Ok); }} />
    );
};
const Host = () => {
    const [shown, show] = useDialog(SampleDialog);
    host.show = show;
    return React.createElement(shown);
};
const openDialogs = () => document.querySelectorAll('[role="dialog"]').length;

describe('when an earlier opening succeeds after the dialog was opened again', () => {
    let dialog: DialogInTheDom;

    beforeEach(async () => {
        host.newerOpeningEnded = false;
        dialog = await render(<Host />);
    });
    afterEach(async () => unmount(dialog));

    describe('and its command was still executing', () => {
        let succeed!: (result: Result) => void;

        beforeEach(async () => {
            host.closesOnSuccess = false;
            execution.run = () => new Promise<Result>((resolve) => { succeed = resolve; });
            await act(async () => { void host.show(); });
            await click('Ok');
            await act(async () => reopen());
            await act(async () => succeed({ isSuccess: true, response: {} }));
        });

        it('should leave the newer opening waiting for its own result', () => { host.newerOpeningEnded.should.equal(false); });
        it('should keep the newer opening on screen', () => { openDialogs().should.equal(1); });
    });

    describe('and its success callback had already closed it', () => {
        beforeEach(async () => {
            host.closesOnSuccess = true;
            execution.run = () => Promise.resolve({ isSuccess: true, response: {} });
            // The host opens again as soon as the first opening reports its result, which is before the
            // dialog's own close for that first opening follows.
            await act(async () => { void host.show().then(reopen); });
            await click('Ok');
        });

        it('should leave the newer opening waiting for its own result', () => { host.newerOpeningEnded.should.equal(false); });
        it('should keep the newer opening on screen', () => { openDialogs().should.equal(1); });
    });
});
