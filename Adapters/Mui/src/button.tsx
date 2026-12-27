// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { forwardRef, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import MuiButton from '@mui/material/Button';
import MuiCircularProgress, { circularProgressClasses } from '@mui/material/CircularProgress';
import MuiIconButton from '@mui/material/IconButton';
import MuiTooltip from '@mui/material/Tooltip';
import type { ButtonProps, IconButtonProps } from '@cratis/components/Common';
import {
    muiColorForTone,
    muiSize,
    muiVariant,
    resolveButtonAppearance,
    type ResolvedButtonAppearance,
} from './buttonAppearance.js';
import { classNames, renderIcon } from './shared.js';

type ButtonParts = ButtonProps['pt'];

const buttonIcon = (icon: ReactNode, pt: ButtonParts, loading: boolean) => {
    const part = pt?.icon;
    return (
        <span
            {...part}
            className={classNames('cratis-mui-button__icon', part?.className)}
            data-cratis-part='icon'
            aria-hidden={part?.['aria-hidden'] ?? true}
            // Hidden rather than removed, so a loading button keeps its size.
            style={loading ? { ...part?.style, visibility: 'hidden' } : part?.style}
        >
            {renderIcon(icon)}
        </span>
    );
};

const buttonLabel = (label: ReactNode, children: ReactNode, pt: ButtonParts) => {
    const part = pt?.label;
    return (
        <span
            {...part}
            className={classNames('cratis-mui-button__label', part?.className)}
            data-cratis-part='label'
        >
            {label}
            {children}
        </span>
    );
};

interface MuiButtonContentProps {
    readonly icon: ReactNode;
    readonly label: ReactNode;
    readonly children: ReactNode;
    readonly pt: ButtonParts;
    readonly loading: boolean;
}

const MuiButtonContent = ({ icon, label, children, pt, loading }: MuiButtonContentProps) => {
    const hasLabel = label !== undefined || children !== undefined;
    return (
        <>
            {icon ? buttonIcon(icon, pt, loading) : null}
            {hasLabel ? buttonLabel(label, children, pt) : null}
        </>
    );
};

const muiButtonStyles = (appearance: ResolvedButtonAppearance) => {
    const link = appearance.variant === 'link';
    return {
        borderRadius: appearance.shape === 'pill' ? 9999 : undefined,
        textTransform: link ? 'none' : undefined,
        padding: link ? 0 : undefined,
        minWidth: link ? 0 : undefined,
    };
};

// The size has zero specificity so application class rules on the spinner part win.
const spinnerStyles = {
    '*:where(&)': { width: 16, height: 16 },
    '@media (prefers-reduced-motion: reduce)': {
        animation: 'none',
        [`& .${circularProgressClasses.circle}`]: { animation: 'none' },
    },
};

const muiLoadingIndicator = (pt: ButtonParts) => {
    const part = pt?.spinner;
    return (
        <MuiCircularProgress
            {...part}
            color='inherit'
            sx={spinnerStyles}
            // MUI sizes through inline style, which would beat every class rule.
            style={{ width: undefined, height: undefined, ...part?.style }}
            className={classNames('cratis-mui-button__spinner', part?.className)}
            data-cratis-part='spinner'
            aria-hidden='true'
        />
    );
};

const withMuiTooltip = (
    element: ReactElement,
    tooltip: string | undefined,
    options: ButtonProps['tooltipOptions'],
) => {
    if (!tooltip) return element;
    return (
        <MuiTooltip
            title={tooltip}
            placement={options?.position}
            classes={{ tooltip: options?.className ?? '' }}
        >
            {element}
        </MuiTooltip>
    );
};

/**
 * Root attributes where an explicit value must beat the part: a loading button is always busy,
 * otherwise an explicit `aria-busy` (a busy but focusable button) wins over `pt.root`, and the
 * title falls back to `pt.root`.
 */
const rootState = (
    loading: boolean,
    props: { 'aria-busy'?: ButtonProps['aria-busy']; title?: string },
    root: NonNullable<ButtonParts>['root'],
    fallbackTitle?: string,
) => ({
    'aria-busy': loading ? true : (props['aria-busy'] ?? root?.['aria-busy']),
    title: props.title ?? fallbackTitle ?? root?.title,
});

interface ButtonChrome {
    readonly baseClassName: string;
    readonly pt: ButtonParts;
    readonly className: string | undefined;
    readonly style: CSSProperties | undefined;
    readonly appearance: ResolvedButtonAppearance;
    readonly size: 'small' | 'normal' | 'large';
    readonly loading: boolean;
}

/** Class, style, color, size and loading props shared by the button and icon button roots. */
const chromeProps = ({
    baseClassName,
    pt,
    className,
    style,
    appearance,
    size,
    loading,
}: ButtonChrome) => {
    const root = pt?.root;
    return {
        className: classNames(baseClassName, root?.className, className),
        style: { ...root?.style, ...style },
        color: muiColorForTone(appearance.tone),
        size: muiSize(size),
        loading,
        loadingIndicator: muiLoadingIndicator(pt),
    };
};

/** The canonical state data attributes both button roots expose. */
const stateAttributes = (
    appearance: ResolvedButtonAppearance,
    size: string,
    disabled: boolean,
    loading: boolean,
) => ({
    'data-variant': appearance.variant,
    'data-tone': appearance.tone,
    'data-severity': appearance.severity,
    'data-shape': appearance.shape,
    'data-size': size,
    'data-disabled': disabled || undefined,
    'data-loading': loading || undefined,
});

const isDisabled = (disabled: boolean | undefined, loading: boolean) =>
    Boolean(disabled || loading);

const isIconOnly = (icon: ReactNode, label: ReactNode, children: ReactNode) =>
    Boolean(icon) && label === undefined && !children;

export const MuiButtonSlot = forwardRef<HTMLButtonElement, ButtonProps>(function MuiButtonSlot(
    {
        label,
        icon,
        loading = false,
        tooltip,
        tooltipOptions,
        pt,
        variant,
        tone,
        shape,
        text,
        link,
        outlined,
        rounded,
        severity,
        size = 'normal',
        disabled,
        type = 'button',
        title,
        autoFocus,
        onClick,
        className,
        style,
        children,
        ...nativeProps
    },
    ref,
) {
    const appearance = resolveButtonAppearance({
        variant,
        tone,
        shape,
        text,
        link,
        outlined,
        rounded,
        severity,
    });
    const effectiveDisabled = isDisabled(disabled, loading);
    const button = (
        <MuiButton
            {...pt?.root}
            {...nativeProps}
            ref={ref}
            type={type}
            autoFocus={autoFocus}
            disabled={effectiveDisabled}
            onClick={onClick}
            {...chromeProps({
                baseClassName: 'cratis-mui-button',
                pt,
                className,
                style,
                appearance,
                size,
                loading,
            })}
            variant={muiVariant(appearance.variant)}
            sx={muiButtonStyles(appearance)}
            {...rootState(loading, { 'aria-busy': nativeProps['aria-busy'], title }, pt?.root)}
            data-cratis-part='root'
            {...stateAttributes(appearance, size, effectiveDisabled, loading)}
            data-icon-only={isIconOnly(icon, label, children) || undefined}
        >
            <MuiButtonContent icon={icon} label={label} pt={pt} loading={loading}>
                {children}
            </MuiButtonContent>
        </MuiButton>
    );
    return withMuiTooltip(button, tooltip, tooltipOptions);
});

export const MuiIconButtonSlot = forwardRef<HTMLButtonElement, IconButtonProps>(
    function MuiIconButtonSlot(
        {
            icon,
            loading = false,
            tooltip,
            tooltipOptions,
            pt,
            variant,
            tone,
            shape = 'pill',
            text,
            link,
            outlined,
            rounded,
            severity,
            size = 'normal',
            disabled,
            type = 'button',
            title,
            autoFocus,
            onClick,
            className,
            style,
            'aria-label': ariaLabel,
            ...nativeProps
        },
        ref,
    ) {
        const appearance = resolveButtonAppearance({
            variant,
            tone,
            shape,
            text,
            link,
            outlined,
            rounded,
            severity,
        });
        const effectiveDisabled = isDisabled(disabled, loading);
        const button = (
            <MuiIconButton
                {...pt?.root}
                {...nativeProps}
                ref={ref}
                type={type}
                title={title}
                autoFocus={autoFocus}
                disabled={effectiveDisabled}
                onClick={onClick}
                {...chromeProps({
                    baseClassName: 'cratis-mui-icon-button',
                    pt,
                    className,
                    style,
                    appearance,
                    size,
                    loading,
                })}
                sx={{ borderRadius: appearance.shape === 'pill' ? '50%' : 1 }}
                aria-label={ariaLabel}
                aria-busy={loading || undefined}
                data-cratis-part='root'
                {...stateAttributes(appearance, size, effectiveDisabled, loading)}
                data-icon-only='true'
            >
                {buttonIcon(icon, pt, loading)}
            </MuiIconButton>
        );
        return withMuiTooltip(button, tooltip, tooltipOptions);
    },
);
