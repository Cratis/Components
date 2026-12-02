// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import type { ICommandResult } from '@cratis/arc/commands';
import type {} from 'chai/register-should';
import { given } from '../../given';
import { a_dialog_with_a_real_form, dialogs } from './given/a_dialog_with_a_real_form';

describe.each(dialogs)('when executing %s through the form ref while a custom field error is set', (_name, dialog) =>
    given(a_dialog_with_a_real_form, form => {
        let result: ICommandResult<unknown>;

        beforeEach(async () => {
            await form.render(dialog);
            await act(async () => form.context.setCustomFieldError('code', 'Example code is taken'));
            await act(async () => { result = await form.formRef.current!.execute(); });
        });

        it('should not reach HTTP', () => form.http.callCount.should.equal(0));
        it('should not succeed', () => result.isSuccess.should.be.false);
        it('should return an invalid result', () => result.isValid.should.be.false);
        it('should name the field', () => result.validationResults.map(entry => entry.members).should.deep.equal([['code']]));
        it('should carry the message', () => result.validationResults.map(entry => entry.message).should.deep.equal(['Example code is taken']));
        it('should report the failure with the returned result', () => form.onFailed.calledOnceWithExactly(result).should.be.true);
        it('should report the validation failure', () => form.onValidationFailure.calledOnceWithExactly(result.validationResults).should.be.true);
        it('should keep the dialog open', () => form.closeDialog.callCount.should.equal(0));
    })());
