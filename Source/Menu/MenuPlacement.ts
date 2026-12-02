// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** Which edge of the trigger a {@link Menu} panel opens against. */
export type MenuSide = 'right' | 'below';

/**
 * Which physical edge of the trigger a {@link Menu} panel lines up with: left or right for a panel below the
 * trigger, top or bottom for a panel beside it. It does not flip in right-to-left layouts.
 */
export type MenuAlign = 'start' | 'end';
