// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ReactNode } from 'react';
import { useCloseMenu } from './MenuContext';

/** Props for {@link MenuItem}. */
export interface MenuItemProps {
    /** Called when the item is chosen by click, Enter or Space. The menu then closes. */
    onSelect?: () => void;

    /** Shows the item and keeps it out of arrow-key navigation and selection. */
    disabled?: boolean;

    /** A glyph shown before the label. */
    icon?: ReactNode;

    /** The item's label. Falls back to the children. */
    label?: ReactNode;

    /** Extra class name. */
    className?: string;

    /** The item's content, when no `label` is given. */
    children?: ReactNode;
}

/** One choice in a {@link Menu}. Choosing it calls `onSelect` and closes the menu. */
export const MenuItem = ({ onSelect, disabled = false, icon, label, className, children }: MenuItemProps) => {
    const close = useCloseMenu();
    return (
        <button
            type='button'
            role='menuitem'
            tabIndex={-1}
            disabled={disabled}
            className={['cratis-menu__item', className].filter(Boolean).join(' ')}
            data-cratis-component='MenuItem'
            onClick={() => {
                onSelect?.();
                close();
            }}
        >
            {icon !== undefined && <span className='cratis-menu__item-icon' aria-hidden='true'>{icon}</span>}
            <span className='cratis-menu__item-label'>{label ?? children}</span>
        </button>
    );
};
