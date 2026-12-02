// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useRef } from 'react';
import { filterDOMProps } from 'react-aria/filterDOMProps';
import { useNumberField } from 'react-aria/useNumberField';
import { ButtonContext, GroupContext, InputContext, Provider, useRenderProps } from 'react-aria-components';
import { NumberFieldStateContext, type NumberFieldProps } from 'react-aria-components/NumberField';
import { useNumberFieldState } from 'react-stately/useNumberFieldState';

interface RegionalNumberFieldProps extends NumberFieldProps {
    formatLocale?: string;
}

/** Give the parser a regional locale without changing the UI locale read by the accessibility hook. */
export const RegionalNumberField = ({ formatLocale, ...props }: RegionalNumberFieldProps) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const state = useNumberFieldState({ ...props, locale: formatLocale ?? 'en-US', validationBehavior: 'aria' });
    const fieldProps = Object.fromEntries(Object.entries(props).filter(([key]) => !key.startsWith('data-'))) as NumberFieldProps;
    const { groupProps, inputProps, incrementButtonProps, decrementButtonProps, isInvalid } = useNumberField(
        { ...fieldProps, validationBehavior: 'aria' }, state, inputRef,
    );
    const renderProps = useRenderProps({
        ...props,
        values: { state, isInvalid, isDisabled: !!props.isDisabled, isReadOnly: !!props.isReadOnly, isRequired: !!props.isRequired },
    });
    const { id: _id, ...domProps } = filterDOMProps(props, { global: true });
    return (
        <Provider values={[
            [NumberFieldStateContext, state],
            [GroupContext, groupProps],
            [InputContext, { ...inputProps, ref: inputRef }],
            [ButtonContext, { slots: { increment: incrementButtonProps, decrement: decrementButtonProps } }],
        ]}>
            <div
                {...domProps}
                {...renderProps}
                data-disabled={props.isDisabled || undefined}
                data-readonly={props.isReadOnly || undefined}
                data-required={props.isRequired || undefined}
                data-invalid={isInvalid || undefined}
            />
            {props.name && (
                <input type='hidden' name={props.name} form={props.form}
                    value={Number.isNaN(state.numberValue) ? '' : state.numberValue} disabled={props.isDisabled || undefined} />
            )}
        </Provider>
    );
};
