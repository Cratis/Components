// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ButtonHTMLAttributes } from 'react';
import { useCratisComponentsConfig } from '../../configuration/CratisComponentsContext';
import { classNames } from '../../ClassNames/classNames';

/** Props for {@link PasswordToggle}. */
export interface PasswordToggleProps {
    /** The part attributes for the toggle button. */
    attributes?: ButtonHTMLAttributes<HTMLButtonElement>;
    visible: boolean;
    showLabel?: string;
    hideLabel?: string;
    onToggle: () => void;
}

/** The button that shows or hides the value of a password field. */
export const PasswordToggle = ({ attributes, visible, showLabel, hideLabel, onToggle }: PasswordToggleProps) => {
    const { messages } = useCratisComponentsConfig();
    const label = visible
        ? (hideLabel ?? messages?.command?.hidePassword ?? 'Hide password')
        : (showLabel ?? messages?.command?.showPassword ?? 'Show password');
    return (
        <button
            {...attributes}
            type='button'
            className={classNames('cratis-password-field__toggle', attributes?.className)}
            data-cratis-part='toggle'
            data-disabled={attributes?.disabled || undefined}
            aria-label={label}
            onClick={onToggle}
        >
            <span aria-hidden='true'>{visible ? '◉' : '○'}</span>
        </button>
    );
};
