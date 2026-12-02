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

/** Presentation props of {@link CheckboxField} that a preview can change. */
export interface CheckboxFieldPresentationProps {
    label?: string;
    'aria-label'?: string;
}

/** Presentation props of {@link ToggleSwitchField} that a preview can change. */
export interface ToggleSwitchFieldPresentationProps {
    label?: string;
    'aria-label'?: string;
}

/** Presentation props of {@link RadioButtonField} that a preview can change. */
export interface RadioButtonFieldPresentationProps {
    label?: string;
    'aria-label'?: string;
}

/** Presentation props of {@link RadioGroupField} that a preview can change. */
export interface RadioGroupFieldPresentationProps {
    layout?: 'horizontal' | 'vertical';
    'aria-label'?: string;
}

/** Presentation props of {@link RatingField} that a preview can change. */
export interface RatingFieldPresentationProps {
    stars?: number;
    'aria-label'?: string;
}

/** Presentation props of {@link SliderField} that a preview can change. */
export interface SliderFieldPresentationProps {
    min?: number;
    max?: number;
    step?: number;
    'aria-label'?: string;
}

const label = { name: 'label', label: 'Label', type: 'string', description: 'Text shown beside the control.' } as const;

/** Presentation props of {@link CheckboxField}. */
export const checkboxFieldDescriptor = describeComponent<CheckboxFieldPresentationProps>('CheckboxField', [label, ariaLabel]);

/** Presentation props of {@link ToggleSwitchField}. */
export const toggleSwitchFieldDescriptor = describeComponent<ToggleSwitchFieldPresentationProps>('ToggleSwitchField', [label, ariaLabel]);

/** Presentation props of {@link RadioButtonField}. */
export const radioButtonFieldDescriptor = describeComponent<RadioButtonFieldPresentationProps>('RadioButtonField', [label, ariaLabel]);

/** Presentation props of {@link RadioGroupField}. */
export const radioGroupFieldDescriptor = describeComponent<RadioGroupFieldPresentationProps>('RadioGroupField', [
    {
        name: 'layout',
        label: 'Layout',
        type: 'enum',
        values: ['horizontal', 'vertical'],
        defaultValue: 'vertical',
    },
    ariaLabel,
]);

/** Presentation props of {@link RatingField}. */
export const ratingFieldDescriptor = describeComponent<RatingFieldPresentationProps>('RatingField', [
    { name: 'stars', label: 'Stars', type: 'number', defaultValue: 5 },
    ariaLabel,
]);

/** Presentation props of {@link SliderField}. */
export const sliderFieldDescriptor = describeComponent<SliderFieldPresentationProps>('SliderField', [
    { name: 'min', label: 'Minimum', type: 'number', defaultValue: 0 },
    { name: 'max', label: 'Maximum', type: 'number', defaultValue: 100 },
    { name: 'step', label: 'Step', type: 'number', defaultValue: 1 },
    ariaLabel,
]);

/** Presentation props of {@link ColorPickerField} that a preview can change. */
export interface ColorPickerFieldPresentationProps {
    inline?: boolean;
    defaultColor?: string;
    'aria-label'?: string;
}

/** Presentation props of {@link ChipsField} that a preview can change. */
export interface ChipsFieldPresentationProps {
    placeholder?: string;
    max?: number;
    separator?: string;
    addOnBlur?: boolean;
    allowDuplicate?: boolean;
    'aria-label'?: string;
}

/** Presentation props of {@link ColorPickerField}. */
export const colorPickerFieldDescriptor = describeComponent<ColorPickerFieldPresentationProps>('ColorPickerField', [
    { name: 'inline', label: 'Inline', type: 'boolean', defaultValue: false },
    { name: 'defaultColor', label: 'Default color', type: 'string', defaultValue: '000000', description: 'Six-digit hex shown while the field has no value.' },
    ariaLabel,
]);

/** Presentation props of {@link ChipsField}. */
export const chipsFieldDescriptor = describeComponent<ChipsFieldPresentationProps>('ChipsField', [
    placeholder,
    { name: 'max', label: 'Maximum chips', type: 'number' },
    { name: 'separator', label: 'Separator', type: 'string', description: 'Characters that split typed text into chips.' },
    { name: 'addOnBlur', label: 'Add on blur', type: 'boolean', defaultValue: false },
    { name: 'allowDuplicate', label: 'Allow duplicates', type: 'boolean', defaultValue: false },
    ariaLabel,
]);
