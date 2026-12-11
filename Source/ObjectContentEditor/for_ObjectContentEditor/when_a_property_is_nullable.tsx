// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { DatePickerInput } from '../../Common/DatePickerInput';
import { an_editor } from './given/an_editor';

vi.mock('../../Common/DatePickerInput', () => ({ DatePickerInput: vi.fn(() => null) }));

const schema = {
    properties: {
        seen: { type: 'string', format: 'date-time?' },
        anything: { type: 'string', format: '?' },
        email: { type: 'string', format: 'email?' },
        name: { type: 'string' },
    },
};

describe('when validating nullable properties', () => {
    let editor: an_editor;
    const onValidationChange = vi.fn();

    beforeEach(async () => {
        editor = new an_editor();
        onValidationChange.mockClear();
        vi.mocked(DatePickerInput).mockClear();
        await editor.render({ object: { seen: null, email: 'bad', name: '' }, schema, editMode: true, onValidationChange });
    });
    afterEach(async () => editor.dispose());

    it('should edit a nullable date-time with the date picker, including time', () => {
        const call = vi.mocked(DatePickerInput).mock.calls.find(([props]) => props['aria-label'] === 'seen');
        call![0].showTime!.should.equal(true);
    });

    it('should accept null and omitted values for nullable properties', () => {
        editor.find('[aria-label="anything"]').hasAttribute('aria-invalid').should.equal(false);
        editor.container.textContent!.split('This field is required').length.should.equal(2);
    });

    it('should still validate a malformed value in a nullable property', () => {
        editor.find('[aria-label="email"]').parentElement!.textContent!.should.equal('Invalid email format');
    });

    it('should still require a non-nullable property', () => {
        editor.find('[aria-label="name"]').parentElement!.textContent!.should.equal('This field is required');
        onValidationChange.mock.lastCall!.should.deep.equal([true]);
    });
});
