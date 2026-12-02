// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { Icon } from '../Common/Icon';

/** One button in a {@link FloatingToolbar}. */
export interface FloatingToolbarAction {
    /** Identifies the action: the React key and the button's `data-action-id`. */
    id: string;

    /** The button's accessible name and tooltip. */
    label: string;

    /** The glyph shown in the button: a React node or an icon-font class. */
    icon?: Icon;

    /** Shows a colour chip instead of the icon. Any CSS colour value, such as `#facc15` or `var(--my-color)`. */
    swatch?: string;

    /** Called when the button is pressed. */
    onClick?: () => void;

    /** Makes the action a toggle: `aria-pressed` follows it. Leave it undefined for a plain action. */
    active?: boolean;

    /** Styles the action as destructive. */
    danger?: boolean;

    /** Draws a divider before the action. Ignored on the first action. */
    separated?: boolean;

    /** Blocks `onClick` and keeps the button out of arrow-key navigation. */
    disabled?: boolean;
}
