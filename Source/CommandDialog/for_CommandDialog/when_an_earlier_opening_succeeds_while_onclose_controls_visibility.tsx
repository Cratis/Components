// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import React, { act } from 'react';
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

const host = { setVisible: (_: boolean) => undefined as void };
const Host = ({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) => {
    const [visible, setVisible] = React.useState(true);
    host.setVisible = setVisible;
    return (
        <CommandDialog<SampleCommand> command={SampleCommand} title='Example' visible={visible}
            onSuccess={onSuccess} onClose={() => { onClose(); setVisible(false); }} />
    );
};
const openDialogs = () => document.querySelectorAll('[role="dialog"]').length;

describe('when an earlier opening succeeds after a controlled dialog was hidden and shown again', () => {
    let dialog: DialogInTheDom;
    let succeed!: (result: object) => void;
    const onClose = vi.fn();
    const onSuccess = vi.fn();

    beforeEach(async () => {
        onClose.mockReset();
        onSuccess.mockReset();
        execute.mockReset().mockImplementation(() => new Promise((resolve) => { succeed = resolve; }));
        dialog = await render(<Host onClose={onClose} onSuccess={onSuccess} />);
        await click('Ok');
        await act(async () => host.setVisible(false));
        await act(async () => host.setVisible(true));
        await act(async () => succeed({ isSuccess: true, response: {} }));
    });
    afterEach(async () => unmount(dialog));

    it('should not call the close handler for the earlier submission', () => { onClose.mock.calls.length.should.equal(0); });
    it('should keep the newer opening on screen', () => { openDialogs().should.equal(1); });
    it('should still report the command result', () => { onSuccess.mock.calls.length.should.equal(1); });
});
