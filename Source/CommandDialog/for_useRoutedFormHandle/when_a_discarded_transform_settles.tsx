// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import type {} from 'chai/register-should';
import { given } from '../../given';
import { a_dialog_with_a_real_form, dialogs, type SampleCommand } from './given/a_dialog_with_a_real_form';

describe.each(dialogs)('when the %s form is edited while an async transform is pending', (_name, dialog) =>
    given(a_dialog_with_a_real_form, form => {
        beforeEach(async () => {
            let finish!: (values: SampleCommand) => void;
            await form.render(dialog, () => new Promise<SampleCommand>(resolve => { finish = resolve; }) as unknown as SampleCommand);
            await act(async () => { void form.formRef.current!.execute(); });
            await act(async () => form.context.setCommandValues({ code: 'edited' } as SampleCommand));
            await act(async () => finish(Object.assign(Object.create(Object.getPrototypeOf(form.context.commandInstance)), form.context.commandInstance, { code: 'transformed' })));
        });

        it('should not reach HTTP', () => form.http.callCount.should.equal(0));
        it('should keep the edited value', () => (form.context.commandInstance as SampleCommand).code!.should.equal('edited'));
    })());
