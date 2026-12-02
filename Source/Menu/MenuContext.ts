// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createContext, useContext } from 'react';

/**
 * Closes the menu that holds the caller.
 * @param restoreFocus - Whether focus returns to the trigger. Defaults to true; pass false when focus is moving elsewhere.
 */
export type CloseMenu = (restoreFocus?: boolean) => void;

const noop: CloseMenu = () => undefined;

/** The close action of the nearest enclosing {@link Menu}; a no-op outside one. */
export const MenuContext = createContext<CloseMenu>(noop);

/** Reads the close action of the nearest enclosing menu. */
export const useCloseMenu = (): CloseMenu => useContext(MenuContext);
