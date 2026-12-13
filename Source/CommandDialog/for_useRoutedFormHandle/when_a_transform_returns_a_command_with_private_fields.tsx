// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import type {} from 'chai/register-should';
import { Command } from '@cratis/arc/commands';
import { PropertyDescriptor } from '@cratis/arc/reflection';
import { given } from '../../given';
import { a_dialog_with_a_real_form, dialogs, type SampleCommand } from './given/a_dialog_with_a_real_form';

class PrivateFieldCommand extends Command {
    readonly route = '/api/sample';
    readonly propertyDescriptors = [new PropertyDescriptor('code', String, true)];
    #code: string | undefined = 'Original';

    constructor() { super(Object, false); }
    get requestParameters(): string[] { return []; }
    get code() { return this.#code; }
    set code(value: string | undefined) {
        this.#code = value;
        this.propertyChanged('code');
    }
}

const transforms = [
    ['returns the edited draft', (draft: SampleCommand) => {
        draft.code = 'Edited';
        return draft;
    }],
    ['returns a new instance', () => {
        const replacement = new PrivateFieldCommand();
        replacement.code = 'Edited';
        return replacement;
    }],
] as const;

describe.each(dialogs)('when executing %s with private-field command properties', (_name, dialog) => {
    describe.each(transforms)('and the transform %s', (_description, transform) =>
        given(a_dialog_with_a_real_form, form => {
            beforeEach(async () => {
                await form.render(dialog, transform, PrivateFieldCommand);
                await act(async () => { await form.formRef.current!.execute(); });
            });

            it('should send the edited code', () =>
                JSON.parse(form.http.firstCall.args[1]!.body as string).code.should.equal('Edited'));
        })());
});
