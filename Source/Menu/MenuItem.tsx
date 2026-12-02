// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useCloseMenu } from './MenuContext';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';

/** Props for {@link MenuItem}. */
export interface MenuItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'role' | 'type' | 'children'> {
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

const menuItemDescriptor = describeComponent<MenuItemProps>('MenuItem', [
    { name: 'disabled', label: 'Disabled', type: 'boolean', defaultValue: false },
]);

/**
 * One choice in a {@link Menu}. Choosing it calls `onSelect` and closes the menu. Other attributes (`id`,
 * `aria-*`, `data-*`) go to the button. Use it in the default `role='menu'` panel; in `role='dialog'` mode
 * use regular buttons and content, because `menuitem` is only valid inside a menu.
 */
export const MenuItem = (incoming: MenuItemProps) => {
    const [presented, marker] = useComponentPresentation(menuItemDescriptor, incoming, incoming.id);
    const { onSelect, disabled = false, icon, label, className, children, ...rest } = presented;
    const close = useCloseMenu();
    return (
        <button
            {...rest}
            type='button'
            role='menuitem'
            tabIndex={-1}
            disabled={disabled}
            className={['cratis-menu__item', className].filter(Boolean).join(' ')}
            {...marker}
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
