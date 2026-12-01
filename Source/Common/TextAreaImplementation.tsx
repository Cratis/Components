// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { forwardRef, type ChangeEvent, type TextareaHTMLAttributes } from 'react';
import type { TextAreaParts, TextAreaProps } from './TextArea';

type AriaInvalid = TextareaHTMLAttributes<HTMLTextAreaElement>['aria-invalid'];

interface TextAreaStateProps {
    invalid: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    ariaInvalid?: AriaInvalid;
    pt: TextAreaParts | undefined;
}

interface TextAreaState {
    effectiveDisabled: boolean | undefined;
    effectiveReadOnly: boolean | undefined;
    effectiveAriaInvalid: AriaInvalid;
    effectiveInvalid: boolean;
}

function resolveInvalidState({
    invalid,
    ariaInvalid,
    pt,
}: TextAreaStateProps): Pick<TextAreaState, 'effectiveAriaInvalid' | 'effectiveInvalid'> {
    const effectiveAriaInvalid =
        ariaInvalid ?? pt?.root?.['aria-invalid'] ?? (invalid || undefined);
    const effectiveInvalid =
        invalid || effectiveAriaInvalid === true || effectiveAriaInvalid === 'true';

    return { effectiveAriaInvalid, effectiveInvalid };
}

function resolveTextAreaState(props: TextAreaStateProps): TextAreaState {
    const effectiveDisabled = props.disabled ?? props.pt?.root?.disabled;
    const effectiveReadOnly = props.readOnly ?? props.pt?.root?.readOnly;

    return { effectiveDisabled, effectiveReadOnly, ...resolveInvalidState(props) };
}

function createChangeHandler(
    pt: TextAreaParts | undefined,
    onChange: TextAreaProps['onChange'],
) {
    return (event: ChangeEvent<HTMLTextAreaElement>) => {
        pt?.root?.onChange?.(event);
        onChange?.(event.currentTarget.value, {
            source: 'user',
            nativeEvent: event.nativeEvent,
        });
    };
}

function composeClassName(partClassName: string | undefined, className: string | undefined) {
    return ['cratis-text-area', partClassName, className]
        .filter(Boolean)
        .join(' ');
}

/** Core implementation for the native text-area presentation slot. */
export const TextAreaImplementation = forwardRef<
    HTMLTextAreaElement,
    TextAreaProps
>(function TextAreaImplementation(
    {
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
        resolveTextAreaState({ invalid, disabled, readOnly, ariaInvalid, pt });

    return (
        <textarea
            {...pt?.root}
            {...nativeProps}
            ref={ref}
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
