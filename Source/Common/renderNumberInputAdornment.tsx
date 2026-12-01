// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { CSSProperties } from 'react';
import { classNames } from '../ClassNames/classNames';
import type { NumberInputPartAttributes } from './NumberInputPartAttributes';
import type { NumberInputProps } from './NumberInputProps';
import { partAttributes } from './numberInputAttributes';

const adornmentClassName = (modifier: string, part: NumberInputPartAttributes | undefined) =>
    classNames('cratis-number-input__adornment', modifier, part?.className);

const adornmentStyle = (part: NumberInputPartAttributes | undefined) =>
    part?.style as CSSProperties | undefined;

const renderPrefix = (prefixId: string, { prefix, pt, disabled = false, invalid = false, readOnly = false }: NumberInputProps) => {
    const part = pt?.prefix;
    return (
        <span
            {...partAttributes(part)}
            id={prefixId}
            className={adornmentClassName('cratis-number-input__prefix', part)}
            style={adornmentStyle(part)}
            data-cratis-part='prefix'
            data-disabled={disabled || undefined}
            data-invalid={invalid || undefined}
            data-readonly={readOnly || undefined}
        >
            {prefix}
        </span>
    );
};

const renderSuffix = (suffixId: string, { suffix, pt, disabled = false, invalid = false, readOnly = false }: NumberInputProps) => {
    const part = pt?.suffix;
    return (
        <span
            {...partAttributes(part)}
            id={suffixId}
            className={adornmentClassName('cratis-number-input__suffix', part)}
            style={adornmentStyle(part)}
            data-cratis-part='suffix'
            data-disabled={disabled || undefined}
            data-invalid={invalid || undefined}
            data-readonly={readOnly || undefined}
        >
            {suffix}
        </span>
    );
};

export const renderNumberInputPrefix = (prefixId: string | undefined, props: NumberInputProps) =>
    prefixId && renderPrefix(prefixId, props);

export const renderNumberInputSuffix = (suffixId: string | undefined, props: NumberInputProps) =>
    suffixId && renderSuffix(suffixId, props);
