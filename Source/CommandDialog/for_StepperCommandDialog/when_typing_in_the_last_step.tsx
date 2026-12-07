// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import React, { act, useState } from 'react';
import { userEvent, within } from 'storybook/test';
import { expect, vi } from 'vitest';
import { StepperCommandDialog } from '../StepperCommandDialog';
import { StepperPanel } from '../StepperPanel';
import { render, unmount } from './given/a_stepper_dialog_in_the_dom';

vi.mock('../../Dialogs/Dialog', () => ({
    Dialog: ({ buttons, children }: { buttons: React.ReactNode; children: React.ReactNode }) =>
        <div>{children}{buttons}</div>,
}));

vi.mock('@cratis/arc.react/dialogs', () => ({
    useDialogContext: () => undefined,
}));

vi.mock('@cratis/arc.react/commands', () => {
    const context = { isValid: true, getFieldError: () => undefined };
    const command = {};
    return {
        CommandForm: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
        useCommandFormContext: () => context,
        useCommandInstance: () => command,
    };
});

class SampleCommand {}

function ExampleWizard() {
    const [title, setTitle] = useState('');
    return (
        <StepperCommandDialog command={SampleCommand} title='Example Wizard' isValid={title.length > 0}>
            <StepperPanel header='Introduction'>Example content</StepperPanel>
            <StepperPanel header='Details'>
                <label>
                    Title
                    <input value={title} onChange={(event) => setTitle(event.target.value)} />
                </label>
            </StepperPanel>
        </StepperCommandDialog>
    );
}

describe('when typing in the last step', () => {
    it('should keep typing in the field and leave Submit reachable by Tab', async () => {
        const dialog = await render(<ExampleWizard />);
        try {
            const screen = within(dialog.container);
            await act(async () => userEvent.click(screen.getByRole('button', { name: 'Next' })));
            const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Title' });
            await act(async () => userEvent.click(field));
            expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull();

            await act(async () => userEvent.keyboard('D'));
            const submit = screen.getByRole('button', { name: 'Submit' });
            expect(document.activeElement === field, 'the field keeps focus when Submit appears').toBe(true);

            await act(async () => userEvent.keyboard('emo note'));
            expect(field.value).toBe('Demo note');

            await userEvent.tab();
            await userEvent.tab();
            expect(document.activeElement === submit, 'Tab reaches Submit').toBe(true);
        } finally {
            await unmount(dialog);
        }
    });
});
