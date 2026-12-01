// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import type { ICommandResult } from '@cratis/arc/commands';
import type {} from 'chai/register-should';
import { given } from '../../given';
import { a_dialog_with_a_real_form, dialogs } from './given/a_dialog_with_a_real_form';

describe.each(dialogs)('when executing %s through the form ref and the command succeeds', (_name, dialog) =>
    given(a_dialog_with_a_real_form, form => {
        let result: ICommandResult<unknown>;

        beforeEach(async () => {
            await form.render(dialog);
            await act(async () => { result = await form.formRef.current!.execute(); });
        });

        it('should succeed', () => result.isSuccess.should.be.true);
        it('should publish the result to the form', () => (form.context.commandResult === result).should.be.true);
        it('should close the dialog with Ok', () => form.closeDialog.args.should.deep.equal([[3]]));
    })());
