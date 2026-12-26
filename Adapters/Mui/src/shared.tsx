// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { SxProps, Theme } from '@mui/material/styles';
import type { ForwardedRef, ReactNode } from 'react';

export const classNames = (...values: readonly (string | undefined)[]) =>
    values.filter(Boolean).join(' ');

export type DataAttributes = {
    [name: `data-${string}`]: string | number | boolean | undefined;
};

export const assignRef = <T,>(ref: ForwardedRef<T>, value: T | null) => {
    if (typeof ref === 'function') ref(value);
    else if (ref) ref.current = value;
};

export const renderIcon = (icon: ReactNode) =>
    typeof icon === 'string' ? <i className={icon} aria-hidden='true' /> : icon;

const focusRing = (color: 'primary' | 'error') => (theme: Theme) =>
    `inset 0 0 0 1px ${(theme.vars ?? theme).palette[color].main}`;

/**
 * The outline of the text, multi-line and number inputs. `:where` keeps the state rules as specific as the
 * base rule, so application overrides still apply. The `:invalid` selectors outrank InputBase's shadow reset.
 */
export const textFieldSx: SxProps<Theme> = {
    border: '1px solid',
    borderColor: 'text.secondary',
    borderRadius: 1,
    boxSizing: 'border-box',
    height: 'auto',
    padding: '8.5px 14px',
    '&:where(:focus)': { borderColor: 'primary.main' },
    '&:where(:focus), &:where(:focus):invalid': { boxShadow: focusRing('primary') },
    '&:where([data-invalid])': { borderColor: 'error.main' },
    '&:where([data-invalid]:focus), &:where([data-invalid]:focus):invalid': { boxShadow: focusRing('error') },
    '&:where([data-disabled])': { borderColor: 'action.disabled' },
    '@media (forced-colors: active)': { '&&:focus': { outline: '2px solid' } },
};
