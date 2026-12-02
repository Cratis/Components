// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { CSSProperties } from 'react';
import { Button } from 'react-aria-components/NumberField';
import { classNames } from '../ClassNames/classNames';
import { NumberInputCommitReason } from './NumberInputCommitReason';
import type { NumberInputPartAttributes } from './NumberInputPartAttributes';
import type { NumberInputProps } from './NumberInputProps';
import { partAttributes } from './numberInputAttributes';

interface StepButtonLabelling {
    id?: string;
    'aria-labelledby'?: string;
}

const stepClassName = (part: NumberInputPartAttributes | undefined) =>
    classNames('cratis-number-input__step', part?.className);

const stepStyle = (part: NumberInputPartAttributes | undefined) =>
    part?.style as CSSProperties | undefined;

const stepLabelledBy = (buttonProps: StepButtonLabelling, ariaLabelledBy: string | undefined) =>
    ariaLabelledBy
        ? [buttonProps.id, ariaLabelledBy].filter(Boolean).join(' ')
        : buttonProps['aria-labelledby'];

export const renderNumberInputDecrement = (
    { pt, 'aria-labelledby': ariaLabelledBy, invalid = false, readOnly = false }: NumberInputProps,
    scheduleCommit: (reason: NumberInputCommitReason) => void,
) => {
    const part = pt?.step;
    return (
        <Button
            {...partAttributes(part)}
            slot='decrement'
            className={stepClassName(part)}
            style={stepStyle(part)}
            onPress={() => scheduleCommit(NumberInputCommitReason.Step)}
            render={(buttonProps) => (
                <button
                    {...buttonProps}
                    aria-labelledby={stepLabelledBy(buttonProps, ariaLabelledBy)}
                    data-cratis-part='step'
                    data-step='decrement'
                    data-disabled={buttonProps.disabled || undefined}
                    data-invalid={invalid || undefined}
                    data-readonly={readOnly || undefined}
                />
            )}
        >
            <span aria-hidden='true'>−</span>
        </Button>
    );
};

export const renderNumberInputIncrement = (
    { pt, 'aria-labelledby': ariaLabelledBy, invalid = false, readOnly = false }: NumberInputProps,
    scheduleCommit: (reason: NumberInputCommitReason) => void,
) => {
    const part = pt?.step;
    return (
        <Button
            {...partAttributes(part)}
            slot='increment'
            className={stepClassName(part)}
            style={stepStyle(part)}
            onPress={() => scheduleCommit(NumberInputCommitReason.Step)}
            render={(buttonProps) => (
                <button
                    {...buttonProps}
                    aria-labelledby={stepLabelledBy(buttonProps, ariaLabelledBy)}
                    data-cratis-part='step'
                    data-step='increment'
                    data-disabled={buttonProps.disabled || undefined}
                    data-invalid={invalid || undefined}
                    data-readonly={readOnly || undefined}
                />
            )}
        >
            <span aria-hidden='true'>+</span>
        </Button>
    );
};
