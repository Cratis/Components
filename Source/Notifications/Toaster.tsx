// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import {
    useState,
    useSyncExternalStore,
    type ButtonHTMLAttributes,
    type HTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import {
    getToastSnapshot,
    subscribeToToasts,
    type ToastRecord,
    type ToastSeverity,
} from './toast';
import { ToastCloseButton } from './ToastCloseButton';
import { ToastContent } from './ToastContent';
import { useToastAutoDismiss } from './useToastAutoDismiss';
import type { ExactPartKeys } from '../types/ExactPartKeys';
import type { PartsOf } from '../types/parts';
import { classNames } from '../ClassNames/classNames';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';

/** Supported viewport positions for the global toast region. */
export type ToasterPosition =
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right';

/** Stable part attributes for {@link Toaster}. */
export interface ToasterPassThrough {
    /** Accessible toast region. */
    region?: HTMLAttributes<HTMLDivElement>;
    /** One toast article. */
    toast?: HTMLAttributes<HTMLElement>;
    /** Severity/custom icon wrapper. */
    icon?: HTMLAttributes<HTMLSpanElement>;
    /** Toast content wrapper. */
    content?: HTMLAttributes<HTMLDivElement>;
    /** Toast title. */
    title?: HTMLAttributes<HTMLDivElement>;
    /** Toast description. */
    description?: HTMLAttributes<HTMLDivElement>;
    /** Dismiss button. */
    close?: ButtonHTMLAttributes<HTMLButtonElement>;
    /** Optional toast action button. */
    action?: ButtonHTMLAttributes<HTMLButtonElement>;
}

const toasterPartsMatchManifest: ExactPartKeys<
    ToasterPassThrough,
    PartsOf<'Toaster'>
> = true;
void toasterPartsMatchManifest;

/** Props for the global accessible toast region. */
export interface ToasterProps {
    /** Viewport position. */
    position?: ToasterPosition;
    /** Maximum visible toast count. */
    limit?: number;
    /** Default timeout in milliseconds. */
    timeout?: number;
    /** Accessible label for dismiss buttons. Falls back to the provider's `notifications.dismiss` message, then `'Dismiss'`. */
    dismissAriaLabel?: string;
    /** Accessible name for the toast region. Falls back to the provider's `notifications.region` message, then `'Notifications'`. */
    regionAriaLabel?: string;
    /** Stable part attributes. */
    pt?: ToasterPassThrough;
}

const severitySymbol: Record<ToastSeverity, string> = {
    normal: '●',
    success: '✓',
    info: 'ⓘ',
    warn: '⚠',
    error: '⨯',
    secondary: '●',
    contrast: '●',
};

const emptyToasts: ToastRecord[] = [];

interface ToastFrameProps {
    item: ToastRecord;
    timeout: number;
    dismissAriaLabel: string;
    pt?: ToasterPassThrough;
}

const ToastFrame = ({ item, timeout, dismissAriaLabel, pt }: ToastFrameProps) => {
    const [paused, setPaused] = useState(false);

    useToastAutoDismiss(item, paused, timeout);

    const severity = item.severity ?? 'normal';
    return (
        <article
            {...pt?.toast}
            className={classNames('cratis-toast', pt?.toast?.className)}
            data-cratis-part='toast'
            data-severity={severity}
            data-loading={item.loading || undefined}
            data-busy={item.loading || undefined}
            role={severity === 'error' ? 'alert' : 'status'}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
            }}
        >
            <span
                {...pt?.icon}
                className={classNames('cratis-toast__icon', pt?.icon?.className)}
                data-cratis-part='icon'
                aria-hidden='true'
            >
                {item.loading
                    ? '◌'
                    : (item.icon ?? severitySymbol[severity])}
            </span>
            <div
                {...pt?.content}
                className={classNames('cratis-toast__content', pt?.content?.className)}
                data-cratis-part='content'
                data-loading={item.loading || undefined}
                data-busy={item.loading || undefined}
            >
                <ToastContent item={item} pt={pt} />
            </div>
            <ToastCloseButton item={item} dismissAriaLabel={dismissAriaLabel} pt={pt} />
        </article>
    );
};

const toasterDescriptor = describeComponent<ToasterProps>('Toaster', [
    { name: 'position', label: 'Position', type: 'enum', values: ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'] satisfies ToasterPosition[], defaultValue: 'top-right' },
    { name: 'limit', label: 'Visible toast limit', type: 'number', defaultValue: 3 },
    { name: 'timeout', label: 'Timeout (ms)', type: 'number', defaultValue: 6000 },
    { name: 'dismissAriaLabel', label: 'Dismiss label', type: 'string' },
    { name: 'regionAriaLabel', label: 'Region label', type: 'string' },
]);

/** App-wide accessible toast region backed by the Cratis-owned toast queue. */
export const Toaster = (incoming: ToasterProps) => {
    const [presented, marker] = useComponentPresentation(toasterDescriptor, incoming);
    const {
        position = 'top-right',
        limit = 3,
        timeout = 6000,
        dismissAriaLabel,
        regionAriaLabel,
        pt,
    } = presented;
    const { messages } = useCratisComponentsConfig();
    const notificationsMessages = messages?.notifications;
    const resolvedDismissAriaLabel =
        dismissAriaLabel ?? notificationsMessages?.dismiss ?? 'Dismiss';
    const resolvedRegionAriaLabel =
        regionAriaLabel ?? notificationsMessages?.region ?? 'Notifications';
    const items = useSyncExternalStore(
        subscribeToToasts,
        getToastSnapshot,
        () => emptyToasts,
    );
    if (typeof document === 'undefined') return null;

    return createPortal(
        <div
            {...pt?.region}
            className={classNames('cratis-toaster', pt?.region?.className)}
            {...marker}
            data-cratis-part='region'
            data-position={position}
            role='region'
            aria-label={resolvedRegionAriaLabel}
            aria-live='polite'
        >
            {items.slice(-limit).map((item) => (
                <ToastFrame
                    key={item.id}
                    item={item}
                    timeout={timeout}
                    dismissAriaLabel={resolvedDismissAriaLabel}
                    pt={pt}
                />
            ))}
        </div>,
        document.body,
    );
};
