// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { KeyboardEvent } from 'react';

/**
 * Selects a focused Canvas shape from the keyboard: Enter or Space does what a click does. Keys
 * pressed inside a nested control (the rename input, the note textarea, the expand button) belong to
 * that control and are left alone.
 */
export const handleShapeSelectKey = (
    event: KeyboardEvent<HTMLElement>,
    id: string,
    onSelect: (id: string, additive: boolean) => void,
) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onSelect(id, event.shiftKey || event.metaKey || event.ctrlKey);
};
