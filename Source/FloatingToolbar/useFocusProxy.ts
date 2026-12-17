// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';
import { tabbablesOf as focusablesOf } from '../Anchoring/tabbables';
import { focusFirstFocusable } from '../Common/toolbarNavigationCandidates';

/** The elements in sequential Tab order; roving `tabindex="-1"` actions are focusable but not Tab stops. */
const tabbablesOf = (container: HTMLElement): HTMLElement[] =>
    focusablesOf(container).filter(element => element.tabIndex >= 0);

/**
 * Bridges Tab order between a portaled toolbar and the place in the page where it is rendered.
 * A zero-size proxy stays in the host; it forwards focus into the toolbar, and Tab at either end of the
 * toolbar continues from the proxy's place in the document.
 * @param proxyRef - The proxy element in the host.
 * @param panelRef - The portaled toolbar.
 * @returns Handlers for the proxy's focus and the toolbar's key presses.
 */
export const useFocusProxy = (proxyRef: RefObject<HTMLElement | null>, panelRef: RefObject<HTMLElement | null>) => {
    const onProxyFocus = useCallback((event: FocusEvent<HTMLElement>) => {
        const panel = panelRef.current;
        const proxy = proxyRef.current;
        if (!panel || !proxy) return;
        const tabbables = tabbablesOf(panel);
        const previous = event.relatedTarget;
        const fromAfter = previous instanceof Node && !!(proxy.compareDocumentPosition(previous) & Node.DOCUMENT_POSITION_FOLLOWING);
        (fromAfter ? tabbables[tabbables.length - 1] : tabbables[0])?.focus();
    }, [proxyRef, panelRef]);

    const onPanelKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
        if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
        const panel = panelRef.current;
        const proxy = proxyRef.current;
        if (!panel || !proxy) return;
        const tabbables = tabbablesOf(panel);
        const current = document.activeElement;
        const edge = event.shiftKey ? tabbables[0] : tabbables[tabbables.length - 1];
        if (!(current instanceof HTMLElement) || current !== edge) return;
        const outside = tabbablesOf(document.body).filter(element => element !== proxy && !panel.contains(element));
        const candidates = event.shiftKey
            ? outside.filter(element => proxy.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING).reverse()
            : outside.filter(element => proxy.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
        if (focusFirstFocusable(candidates, current)) event.preventDefault();
    }, [proxyRef, panelRef]);

    return { onProxyFocus, onPanelKeyDown };
};
