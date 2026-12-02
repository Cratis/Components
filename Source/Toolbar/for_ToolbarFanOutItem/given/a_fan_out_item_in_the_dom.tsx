// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ToolbarFanOutItem } from '../../ToolbarFanOutItem';

let container: HTMLDivElement;
let root: Root;

/** Mounts a fan-out item with one nested child into a real document. */
export const mount = async () => {
    // SAFETY: React's test-environment flag is an intentionally undocumented global absent from DOM typings.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root.render(
        <ToolbarFanOutItem icon='shapes-icon' tooltip='Shapes'><span data-testid='child'>Child</span></ToolbarFanOutItem>,
    ));
};

/** Unmounts the fan-out item and removes its container. */
export const unmount = async () => {
    await act(async () => root.unmount());
    container.remove();
};

/** The fan-out panel. */
export const panel = () => container.querySelector<HTMLElement>('[data-cratis-part="fanout-panel"]')!;

/** The child rendered inside the panel. */
export const child = () => container.querySelector<HTMLElement>('[data-testid="child"]')!;

/** Clicks the trigger, expanding or collapsing the panel. */
export const toggle = () => act(async () => container.querySelector<HTMLElement>('[data-cratis-part="fanout-trigger"]')!.click());

/**
 * Ends a CSS transition on an element the way a browser reports it.
 * @param target - The element whose transition ended.
 * @param propertyName - The transitioned CSS property.
 */
export const endTransition = (target: HTMLElement, propertyName: string) => act(async () => {
    const event = new Event('transitionend', { bubbles: true });
    Object.defineProperty(event, 'propertyName', { value: propertyName });
    target.dispatchEvent(event);
});
