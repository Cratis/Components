// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { expect } from 'chai';
import React from 'react';
import { act } from 'react';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { render, unmount, type DialogInTheDom } from '../../Dialogs/for_Dialog/given/a_dialog_in_the_dom';
import { BranchedCommandDialog } from '../BranchedCommandDialog';

const forms = vi.hoisted(() => ({
    bound: [] as { command: unknown; initialValues?: Record<string, unknown> }[],
    typed: { name: '', apiKey: '' } as Record<string, unknown>,
}));

vi.mock('@cratis/arc.react/dialogs', () => ({
    DialogButtons: { Ok: 1, OkCancel: 2, YesNo: 3, YesNoCancel: 4 },
    DialogResult: { None: 0, Yes: 1, No: 2, Ok: 3, Cancelled: 4 },
    useDialogContext: () => undefined,
}));

vi.mock('@cratis/arc.react/commands', () => ({
    CommandForm: (props: { command: unknown; initialValues?: Record<string, unknown>; children?: React.ReactNode }) => {
        forms.bound.push({ command: props.command, initialValues: props.initialValues });
        return React.createElement('div', null, props.children);
    },
    useCommandFormContext: () => ({
        isValid: true,
        setCommandValues: () => undefined,
        setCommandResult: () => undefined,
    }),
    useCommandInstance: () => forms.typed,
    CommandFormFieldWrapper: (props: { field?: React.ReactNode }) =>
        React.createElement('div', null, props.field),
}));

class AddWithKey {
    name = '';
    apiKey = '';
}

class AddWithSignIn {
    name = '';
}

type Values = { name?: string; apiKey?: string };
enum Source { ApiKey = 'apiKey', SignIn = 'signIn' }

const Harness = () => {
    const [source, setSource] = React.useState(Source.ApiKey);
    return (
        <BranchedCommandDialog<Source, Values>
            branch={source}
            branches={{
                [Source.ApiKey]: { command: AddWithKey, initialValues: { name: 'default' } },
                [Source.SignIn]: { command: AddWithSignIn },
            }}
            carry={['name']}
            title='Add'>
            {(branch) => (
                <>
                    <button id='switch' onClick={() => setSource(Source.SignIn)}>Switch</button>
                    <span id='showing-key'>{String(branch === Source.ApiKey)}</span>
                </>
            )}
        </BranchedCommandDialog>
    );
};

describe('when the branch changes', () => {
    let dialog: DialogInTheDom;

    beforeEach(async () => {
        forms.bound.length = 0;
        forms.typed = { name: 'typed by the person', apiKey: 'sk-secret' };
        dialog = await render(<Harness />);
        await act(async () => {
            (document.getElementById('switch') as HTMLButtonElement).click();
        });
    });

    afterEach(async () => unmount(dialog));

    it('should bind the form to the command of the new branch', () => {
        expect(forms.bound[forms.bound.length - 1].command).to.equal(AddWithSignIn);
    });

    it('should carry over the values named to carry', () => {
        expect(forms.bound[forms.bound.length - 1].initialValues?.name).to.equal('typed by the person');
    });

    it('should leave behind the values not named to carry', () => {
        expect(forms.bound[forms.bound.length - 1].initialValues).not.to.have.property('apiKey');
    });

    it('should hand the new branch to the body', () => {
        expect(document.getElementById('showing-key')?.textContent).to.equal('false');
    });

    it('should start the first branch with its own initial values', () => {
        expect(forms.bound[0].initialValues?.name).to.equal('default');
    });
});
