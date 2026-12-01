// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import React, { act, createRef, useImperativeHandle } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import type { CommandFormHandle } from '@cratis/arc.react/commands';
import { CommandDialog } from '../CommandDialog';

const state = vi.hoisted(() => ({
    confirm: undefined as (() => Promise<boolean>) | undefined,
    commandResult: { isSuccess: true, response: {} },
    execute: vi.fn(),
    independentExecute: vi.fn(),
    closeDialog: vi.fn(),
}));

vi.mock('../../Dialogs/Dialog', () => ({
    Dialog: (props: { onConfirm: () => Promise<boolean> }) => {
        state.confirm = props.onConfirm;
        return React.createElement('div', { role: 'dialog' });
    },
}));
vi.mock('@cratis/arc.react/dialogs', () => ({
    DialogButtons: { OkCancel: 2 },
    DialogResult: { Ok: 3 },
    useDialogContext: () => ({ closeDialog: state.closeDialog }),
}));
vi.mock('@cratis/arc.react/commands', () => ({
    CommandForm: (props: { children?: React.ReactNode; formRef?: React.Ref<unknown> }) => {
        // As Arc's CommandForm does, the form's own handle executes without the dialog taking part.
        useImperativeHandle(props.formRef, () => ({
            execute: state.independentExecute, isExecuting: false, isValid: true, isAuthorized: true,
        }), []);
        return React.createElement('div', null, props.children);
    },
    useCommandFormContext: () => ({ isValid: true, setCommandValues: () => undefined, setCommandResult: () => undefined }),
    useCommandInstance: () => ({ execute: state.execute }),
    CommandFormFieldWrapper: () => null,
}));

class SampleCommand { name = 'Value'; }

describe('when executing through the form ref', () => {
    let root: Root;
    let container: HTMLDivElement;
    const formRef = createRef<CommandFormHandle>();

    const mount = async (guard?: () => Promise<boolean>) => {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        state.execute.mockReset().mockResolvedValue(state.commandResult);
        state.independentExecute.mockReset().mockResolvedValue(state.commandResult);
        state.closeDialog.mockReset();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => root.render(
            <CommandDialog<SampleCommand> command={SampleCommand} title='Example' formRef={formRef} confirmBeforeExecute={guard} />,
        ));
    };
    afterEach(async () => { await act(async () => root.unmount()); container.remove(); });

    describe('and the confirm button is waiting for the confirmation', () => {
        let resolveGuard!: (approved: boolean) => void;
        let outcome: string;

        beforeEach(async () => {
            await mount(() => new Promise<boolean>((resolve) => { resolveGuard = resolve; }));
            await act(async () => { void state.confirm!(); });
            await act(async () => {
                outcome = await formRef.current!.execute().then(() => 'resolved', () => 'rejected');
            });
            await act(async () => resolveGuard(true));
        });

        it('should turn the second submission away', () => { outcome.should.equal('rejected'); });
        it('should execute the command once', () => { state.execute.mock.calls.length.should.equal(1); });
        it('should not execute apart from the dialog', () => { state.independentExecute.mock.calls.length.should.equal(0); });
    });

    describe('and the confirmation is declined', () => {
        let outcome: string;

        beforeEach(async () => {
            await mount(async () => false);
            await act(async () => {
                outcome = await formRef.current!.execute().then(() => 'resolved', () => 'rejected');
            });
        });

        it('should not execute the command', () => { state.execute.mock.calls.length.should.equal(0); });
        it('should not execute apart from the dialog', () => { state.independentExecute.mock.calls.length.should.equal(0); });
        it('should report that the command did not run', () => { outcome.should.equal('rejected'); });
    });

    describe('and the command succeeds', () => {
        let result: unknown;

        beforeEach(async () => {
            await mount();
            await act(async () => { result = await formRef.current!.execute(); });
        });

        it('should resolve with the command result', () => { (result === state.commandResult).should.equal(true); });
        it('should close the dialog as the confirm button does', () => { state.closeDialog.mock.calls.map(call => call[0]).should.deep.equal([3]); });
    });
});
