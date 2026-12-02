// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import React, { act } from 'react';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { StepperPanel } from '../StepperPanel';
import { StepperCommandDialog } from '../StepperCommandDialog';
import { click, render, unmount, type StepperDialogInTheDom } from './given/a_stepper_dialog_in_the_dom';

const execution = vi.hoisted(() => ({ execute: vi.fn() }));
// A stable context without an opening token, as a bare dialog context provides.
const hostContext = vi.hoisted(() => ({ closeDialog: vi.fn() }));
vi.mock('../../Dialogs/Dialog', () => ({
    Dialog: (props: { buttons?: React.ReactNode; children?: React.ReactNode }) =>
        React.createElement('div', null, props.buttons, props.children),
}));
vi.mock('../../Common/Button', () => ({
    Button: (props: { children?: React.ReactNode; disabled?: boolean; onClick?: () => void }) =>
        React.createElement('button', { disabled: props.disabled, onClick: props.onClick }, props.children),
}));
vi.mock('@cratis/arc.react/dialogs', () => ({
    DialogResult: { Ok: 3, Cancelled: 4 }, useDialogContext: () => hostContext,
}));
vi.mock('@cratis/arc.react/commands', () => {
    const context = { isValid: true, setCommandValues: () => undefined, setCommandResult: () => undefined, getFieldError: () => undefined };
    const command = { name: 'Example', execute: () => execution.execute() };
    return {
        CommandForm: (props: { children?: React.ReactNode }) => React.createElement('div', null, props.children),
        useCommandFormContext: () => context,
        useCommandInstance: () => command,
    };
});
class SampleCommand { name = 'Example'; }

describe('when an earlier opening succeeds after the stepper dialog was hidden and shown again without an opening token', () => {
    let dialog: StepperDialogInTheDom;
    let succeed!: (result: object) => void;
    const opening = (visible: boolean) => (
        <StepperCommandDialog<SampleCommand> command={SampleCommand} title='Example' visible={visible}>
            <StepperPanel header='Only Step'>Example content</StepperPanel>
        </StepperCommandDialog>
    );

    beforeEach(async () => {
        hostContext.closeDialog.mockReset();
        execution.execute.mockReset().mockImplementation(() => new Promise((resolve) => { succeed = resolve; }));
        dialog = await render(opening(true));
        await click(dialog, 'Submit');
        await act(async () => dialog.root.render(opening(false)));
        await act(async () => dialog.root.render(opening(true)));
        await act(async () => succeed({ isSuccess: true, response: {} }));
    });
    afterEach(async () => unmount(dialog));

    it('should not close the newer opening', () => { hostContext.closeDialog.mock.calls.length.should.equal(0); });
});
