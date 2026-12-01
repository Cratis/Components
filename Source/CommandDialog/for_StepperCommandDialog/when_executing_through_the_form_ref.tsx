// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import React, { act, createRef, useImperativeHandle } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import type { CommandFormHandle } from '@cratis/arc.react/commands';
import { StepperCommandDialog } from '../StepperCommandDialog';
import { StepperPanel } from '../StepperPanel';

const state = vi.hoisted(() => ({
    submit: undefined as (() => void) | undefined,
    execute: vi.fn(),
    independentExecute: vi.fn(),
}));

vi.mock('../../Dialogs/Dialog', () => ({
    Dialog: (props: { buttons?: React.ReactNode; children?: React.ReactNode }) =>
        React.createElement('div', null, props.buttons, props.children),
}));
vi.mock('../../Common/Button', () => ({
    Button: (props: { children?: React.ReactNode; onClick?: () => void }) => {
        state.submit = props.onClick;
        return React.createElement('button', { onClick: props.onClick }, props.children);
    },
}));
vi.mock('@cratis/arc.react/dialogs', () => ({
    DialogResult: { Ok: 3, Cancelled: 4 }, useDialogContext: () => undefined,
}));
vi.mock('@cratis/arc.react/commands', () => {
    const context = { isValid: true, setCommandValues: () => undefined, setCommandResult: () => undefined, getFieldError: () => undefined };
    const command = { name: 'Example', execute: () => state.execute() };
    return {
        CommandForm: (props: { children?: React.ReactNode; formRef?: React.Ref<unknown> }) => {
            // As Arc's CommandForm does, the form's own handle executes without the dialog taking part.
            useImperativeHandle(props.formRef, () => ({
                execute: state.independentExecute, isExecuting: false, isValid: true, isAuthorized: true,
            }), []);
            return React.createElement('div', null, props.children);
        },
        useCommandFormContext: () => context,
        useCommandInstance: () => command,
    };
});

class SampleCommand { name = 'Example'; }

describe('when executing a stepper dialog through the form ref while the submit button waits for the confirmation', () => {
    let root: Root;
    let container: HTMLDivElement;
    let resolveGuard!: (approved: boolean) => void;
    let outcome: string;
    const formRef = createRef<CommandFormHandle>();

    beforeEach(async () => {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        state.execute.mockReset().mockResolvedValue({ isSuccess: true, response: {} });
        state.independentExecute.mockReset().mockResolvedValue({ isSuccess: true, response: {} });
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => root.render(
            <StepperCommandDialog<SampleCommand> command={SampleCommand} title='Example' formRef={formRef}
                confirmBeforeExecute={() => new Promise<boolean>((resolve) => { resolveGuard = resolve; })}>
                <StepperPanel header='Only Step'>Example content</StepperPanel>
            </StepperCommandDialog>,
        ));
        await act(async () => { state.submit!(); });
        await act(async () => {
            outcome = await formRef.current!.execute().then(() => 'resolved', () => 'rejected');
        });
        await act(async () => resolveGuard(true));
    });
    afterEach(async () => { await act(async () => root.unmount()); container.remove(); });

    it('should turn the second submission away', () => { outcome.should.equal('rejected'); });
    it('should execute the command once', () => { state.execute.mock.calls.length.should.equal(1); });
    it('should not execute apart from the dialog', () => { state.independentExecute.mock.calls.length.should.equal(0); });
});
