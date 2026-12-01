// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { forwardRef, type ChangeEvent, type InputHTMLAttributes } from 'react';
import type { TextInputParts, TextInputProps } from './TextInput';

type AriaInvalid = InputHTMLAttributes<HTMLInputElement>['aria-invalid'];

interface TextInputStateProps {
    invalid: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    ariaInvalid?: AriaInvalid;
    pt: TextInputParts | undefined;
}

interface TextInputState {
    effectiveDisabled: boolean | undefined;
    effectiveReadOnly: boolean | undefined;
    effectiveAriaInvalid: AriaInvalid;
    effectiveInvalid: boolean;
}

function resolveInvalidState({
    invalid,
    ariaInvalid,
    pt,
}: TextInputStateProps): Pick<TextInputState, 'effectiveAriaInvalid' | 'effectiveInvalid'> {
    const effectiveAriaInvalid =
        ariaInvalid ?? pt?.root?.['aria-invalid'] ?? (invalid || undefined);
    const effectiveInvalid =
        invalid || effectiveAriaInvalid === true || effectiveAriaInvalid === 'true';

    return { effectiveAriaInvalid, effectiveInvalid };
}

function resolveTextInputState(props: TextInputStateProps): TextInputState {
    const effectiveDisabled = props.disabled ?? props.pt?.root?.disabled;
    const effectiveReadOnly = props.readOnly ?? props.pt?.root?.readOnly;

    return { effectiveDisabled, effectiveReadOnly, ...resolveInvalidState(props) };
}

function createChangeHandler(
    pt: TextInputParts | undefined,
    onChange: TextInputProps['onChange'],
) {
    return (event: ChangeEvent<HTMLInputElement>) => {
        pt?.root?.onChange?.(event);
        onChange?.(event.currentTarget.value, {
            source: 'user',
            nativeEvent: event.nativeEvent,
        });
    };
}

function composeClassName(partClassName: string | undefined, className: string | undefined) {
    return ['cratis-text-input', partClassName, className]
        .filter(Boolean)
        .join(' ');
}

/** Core implementation for the native text-input presentation slot. */
export const TextInputImplementation = forwardRef<
    HTMLInputElement,
    TextInputProps
>(function TextInputImplementation(
    {
        type = 'text',
        invalid = false,
        onChange,
        pt,
        className,
        style,
        disabled,
        readOnly,
        'aria-invalid': ariaInvalid,
        ...nativeProps
    },
    ref,
) {
    const { effectiveDisabled, effectiveReadOnly, effectiveAriaInvalid, effectiveInvalid } =
        resolveTextInputState({ invalid, disabled, readOnly, ariaInvalid, pt });

    return (
        <input
            {...pt?.root}
            {...nativeProps}
            ref={ref}
            type={type}
            disabled={effectiveDisabled}
            readOnly={effectiveReadOnly}
            aria-invalid={effectiveAriaInvalid}
            onChange={createChangeHandler(pt, onChange)}
            className={composeClassName(pt?.root?.className, className)}
            style={{ ...pt?.root?.style, ...style }}
            data-cratis-part='root'
            data-disabled={effectiveDisabled || undefined}
            data-invalid={effectiveInvalid || undefined}
            data-readonly={effectiveReadOnly || undefined}
        />
    );
});
