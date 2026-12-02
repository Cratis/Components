// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import React, { act, createRef, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import sinon from 'sinon';
import { Command, type ICommandResult } from '@cratis/arc/commands';
import { PropertyDescriptor } from '@cratis/arc/reflection';
import { Guid } from '@cratis/fundamentals';
import { useCommandFormContext, type CommandFormContextValue, type CommandFormHandle } from '@cratis/arc.react/commands';
import { CommandDialog } from '../../CommandDialog';
import { StepperCommandDialog } from '../../StepperCommandDialog';
import { StepperPanel } from '../../StepperPanel';

const state = vi.hoisted(() => ({ closeDialog: undefined as unknown as (result: number) => void }));

vi.mock('../../../Dialogs/Dialog', () => ({
    Dialog: (props: { children?: React.ReactNode }) => React.createElement('div', { role: 'dialog' }, props.children),
}));
vi.mock('@cratis/arc.react/dialogs', () => ({
    DialogButtons: { OkCancel: 2 },
    DialogResult: { Ok: 3, Cancelled: 4 },
    useDialogContext: () => ({ closeDialog: (result: number) => state.closeDialog(result) }),
}));

// An independently authored, generated-shape command; every value is synthetic.
export class SampleCommand extends Command {
    readonly route: string = '/api/sample';
    readonly propertyDescriptors = [new PropertyDescriptor('code', String, true)];
    code: string | undefined = undefined;
    get requestParameters(): string[] { return []; }
    constructor() { super(Object, false); }
}

/** A command with a class-valued property, whose type must survive a transform that returns its argument. */
export class IdentifiedCommand extends SampleCommand {
    readonly propertyDescriptors = [new PropertyDescriptor('code', String, true), new PropertyDescriptor('id', Guid, true)];
    id: Guid = Guid.parse('11111111-2222-3333-4444-555555555555');
}

const successfulResponse = () => new Response(JSON.stringify({
    correlationId: '00000000-0000-0000-0000-000000000000',
    isSuccess: true,
    isAuthorized: true,
    isValid: true,
    hasExceptions: false,
    validationResults: [],
    exceptionMessages: [],
    exceptionStackTrace: '',
    authorizationFailureReason: '',
}), { status: 200 });

interface Callbacks {
    formRef: React.Ref<CommandFormHandle>;
    onFailed: (result: ICommandResult<object>) => void;
    onValidationFailure: (results: ICommandResult<object>['validationResults']) => void;
    onBeforeExecute?: (values: SampleCommand) => SampleCommand;
    command?: new () => SampleCommand;
}

function Probe({ capture }: { capture: (context: CommandFormContextValue<SampleCommand>) => void }) {
    const context = useCommandFormContext<SampleCommand>();
    useLayoutEffect(() => capture(context));
    return null;
}

/** Both command dialogs, so every routed-handle behavior is specified for each of them. */
export const dialogs = [
    ['CommandDialog', (callbacks: Callbacks, probe: React.ReactNode) =>
        <CommandDialog<SampleCommand> {...callbacks} command={callbacks.command ?? SampleCommand} title='Example'>{probe}</CommandDialog>],
    ['StepperCommandDialog', (callbacks: Callbacks, probe: React.ReactNode) =>
        <StepperCommandDialog<SampleCommand> {...callbacks} command={callbacks.command ?? SampleCommand} title='Example'>
            <StepperPanel header='Only Step'>{probe}</StepperPanel>
        </StepperCommandDialog>],
] as const;

/**
 * A command dialog around the real Arc form, context, command and executor. Only the dialog chrome,
 * the dialog host and fetch are substituted.
 */
export class a_dialog_with_a_real_form {
    container!: HTMLDivElement;
    root!: Root;
    context!: CommandFormContextValue<SampleCommand>;
    formRef = createRef<CommandFormHandle>();
    http!: sinon.SinonStub<Parameters<typeof fetch>, ReturnType<typeof fetch>>;
    closeDialog!: sinon.SinonStub;
    onFailed!: sinon.SinonStub;
    onValidationFailure!: sinon.SinonStub;

    constructor() {
        beforeEach(() => {
            (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
            this.closeDialog = sinon.stub();
            this.onFailed = sinon.stub();
            this.onValidationFailure = sinon.stub();
            state.closeDialog = this.closeDialog;
            this.container = document.createElement('div');
            document.body.append(this.container);
            this.root = createRoot(this.container);
            this.http = sinon.stub(globalThis, 'fetch').callsFake(async () => successfulResponse());
        });
        afterEach(async () => {
            await act(async () => this.root.unmount());
            this.container.remove();
            sinon.restore();
        });
    }

    async render(dialog: (typeof dialogs)[number][1], onBeforeExecute?: (values: SampleCommand) => SampleCommand, command?: new () => SampleCommand) {
        const callbacks = { command, formRef: this.formRef, onFailed: this.onFailed, onValidationFailure: this.onValidationFailure, onBeforeExecute };
        const probe = <Probe capture={(context) => { this.context = context; }} />;
        await act(async () => this.root.render(dialog(callbacks, probe)));
    }
}
