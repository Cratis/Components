// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import React, { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import type { ICommandResult } from '@cratis/arc/commands';
import type { CommandFormHandle } from '@cratis/arc.react/commands';
import type {} from 'chai/register-should';
import { useRoutedFormHandle } from '../useRoutedFormHandle';

// An older Arc offers no validateCustomFieldErrors, so the rendered custom field errors stand in.
describe('when executing through the form ref with an older Arc and a custom field error is set', () => {
    const formRef = createRef<CommandFormHandle>();
    const submit = vi.fn();
    const onFailed = vi.fn();
    const onValidationFailure = vi.fn();
    let result: ICommandResult<unknown>;
    let container: HTMLDivElement;

    const Host = () => {
        useRoutedFormHandle<unknown>(formRef, undefined, {
            submit,
            isSubmitting: false,
            isRunning: () => false,
            customFieldErrors: { code: 'Example code is taken' },
            publishResult: () => undefined,
            onFailed,
            onValidationFailure,
        });
        return null;
    };

    beforeEach(async () => {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        submit.mockReset();
        onFailed.mockReset();
        onValidationFailure.mockReset();
        container = document.createElement('div');
        const root = createRoot(container);
        await act(async () => root.render(<Host />));
        await act(async () => { result = await formRef.current!.execute(); });
    });
    afterEach(() => container.remove());

    it('should not run the command', () => { submit.mock.calls.length.should.equal(0); });
    it('should not succeed', () => result.isSuccess.should.be.false);
    it('should return an invalid result', () => result.isValid.should.be.false);
    it('should name the field', () => { result.validationResults.map(entry => entry.members).should.deep.equal([['code']]); });
    it('should report the failure once', () => { onFailed.mock.calls.length.should.equal(1); });
    it('should report the validation failure once', () => { onValidationFailure.mock.calls.length.should.equal(1); });
});
