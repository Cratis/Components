// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import { Guid } from '@cratis/fundamentals';
import type {} from 'chai/register-should';
import { given } from '../../given';
import { IdentifiedCommand, a_dialog_with_a_real_form, dialogs } from './given/a_dialog_with_a_real_form';

describe.each(dialogs)('when executing %s and the transform returns its argument', (_name, dialog) =>
    given(a_dialog_with_a_real_form, form => {
        beforeEach(async () => {
            await form.render(dialog, values => values, IdentifiedCommand);
            await act(async () => { await form.formRef.current!.execute(); });
        });

        it('should execute once', () => form.http.callCount.should.equal(1));
        it('should send the identifier as a string', () =>
            JSON.parse(form.http.firstCall.args[1]!.body as string).id.should.equal('11111111-2222-3333-4444-555555555555'));
        it('should keep a Guid in the form command', () =>
            (form.context.commandInstance as IdentifiedCommand).id.should.be.instanceOf(Guid));
    })());
