// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { MouseEventHandler, RefCallback } from 'react';

/** The props a {@link Menu} hands to its trigger; spread them onto the element that opens the menu. */
export interface MenuTriggerProps {
    /** Lets the menu anchor to the trigger and return focus to it. */
    ref: RefCallback<HTMLElement>;

    /** Toggles the menu. */
    onClick: MouseEventHandler<HTMLElement>;

    /** Announces the kind of popup the trigger opens: `menu`, or `dialog` for a menu holding a form. */
    'aria-haspopup': 'menu' | 'dialog';

    /** Whether the menu is open. */
    'aria-expanded': boolean;

    /** The id of the menu panel. */
    'aria-controls': string;
}
