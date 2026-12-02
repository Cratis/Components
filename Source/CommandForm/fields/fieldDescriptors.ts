// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describeComponent } from '../../configuration/identity/describeComponent';

// Presentation props only: the command value, `onChange`/`onBlur` and the validation `invalid`
// state are bound to the command and are never described.

/** Presentation props of {@link InputTextField} that a preview can change. */
export interface InputTextFieldPresentationProps {
    placeholder?: string;
    type?: string;
    'aria-label'?: string;
}

/** Presentation props of {@link TextAreaField} that a preview can change. */
export interface TextAreaFieldPresentationProps {
    placeholder?: string;
    rows?: number;
    cols?: number;
    'aria-label'?: string;
}

/** Presentation props of {@link NumberField} that a preview can change. */
export interface NumberFieldPresentationProps {
    placeholder?: string;
    min?: number;
    max?: number;
    step?: number;
    'aria-label'?: string;
}

/** Presentation props of {@link PasswordField} that a preview can change. */
export interface PasswordFieldPresentationProps {
    placeholder?: string;
    showLabel?: string;
    hideLabel?: string;
    'aria-label'?: string;
}

const placeholder = { name: 'placeholder', label: 'Placeholder', type: 'string', description: 'Hint shown while the field is empty.' } as const;
const ariaLabel = { name: 'aria-label', label: 'Accessible label', type: 'string' } as const;

/** Presentation props of {@link InputTextField}. */
export const inputTextFieldDescriptor = describeComponent<InputTextFieldPresentationProps>('InputTextField', [
    placeholder,
    {
        name: 'type',
        label: 'Input type',
        type: 'enum',
        values: ['text', 'email', 'password', 'search', 'tel', 'url'],
        defaultValue: 'text',
    },
    ariaLabel,
]);

/** Presentation props of {@link TextAreaField}. */
export const textAreaFieldDescriptor = describeComponent<TextAreaFieldPresentationProps>('TextAreaField', [
    placeholder,
    { name: 'rows', label: 'Rows', type: 'number', defaultValue: 5 },
    { name: 'cols', label: 'Columns', type: 'number' },
    ariaLabel,
]);

/** Presentation props of {@link NumberField}. */
export const numberFieldDescriptor = describeComponent<NumberFieldPresentationProps>('NumberField', [
    placeholder,
    { name: 'min', label: 'Minimum', type: 'number' },
    { name: 'max', label: 'Maximum', type: 'number' },
    { name: 'step', label: 'Step', type: 'number' },
    ariaLabel,
]);

/** Presentation props of {@link PasswordField}. */
export const passwordFieldDescriptor = describeComponent<PasswordFieldPresentationProps>('PasswordField', [
    placeholder,
    { name: 'showLabel', label: 'Show label', type: 'string', defaultValue: 'Show password' },
    { name: 'hideLabel', label: 'Hide label', type: 'string', defaultValue: 'Hide password' },
    ariaLabel,
]);
