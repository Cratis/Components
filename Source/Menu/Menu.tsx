// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPosition } from '../Anchoring/useAnchoredPosition';
import { useFocusReturn } from '../Anchoring/useFocusReturn';
import { useOutsidePress } from '../Anchoring/useOutsidePress';
import { usePortalTarget } from '../Anchoring/usePortalTarget';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';
import { useNearestDialogZIndex } from '../renderer/DialogStackContext';
import { OVERLAY_OFFSET, zIndexAboveDialog } from '../renderer/dialogStack';
import { MenuContext, type CloseMenu } from './MenuContext';
import type { MenuAlign, MenuSide } from './MenuPlacement';
import type { MenuTriggerProps } from './MenuTriggerProps';
import { cycledTabTarget, menuItemsOf, nextMenuItem, tabbablesOf } from './menuNavigation';

/** The semantics of a {@link Menu} panel: a list of items, or a dialog when it holds a form or other content. */
export type MenuRole = 'menu' | 'dialog';

/** Props for {@link Menu}. */
export interface MenuProps {
    /** The accessible name of the panel. */
    label: string;

    /**
     * Renders the element that opens the menu. Spread `props` onto it.
     * @param props - The ref, click handler and ARIA attributes the trigger needs.
     * @param open - Whether the menu is open.
     */
    trigger: (props: MenuTriggerProps, open: boolean) => ReactNode;

    /** Which edge of the trigger the panel opens against. Defaults to `'below'`. */
    side?: MenuSide;

    /**
     * Which edge of the trigger the panel lines up with. These are physical edges, not logical ones: with
     * `side='below'`, `'start'` is the left edge and `'end'` the right edge, and with `side='right'` they are
     * the top and bottom edges. They do not flip in right-to-left layouts. Defaults to `'start'`.
     */
    align?: MenuAlign;

    /** The panel's width in pixels. Defaults to the width of its content. */
    width?: number;

    /** The panel's semantics. Use `'dialog'` for a form or other content. Defaults to `'menu'`. */
    role?: MenuRole;

    /** Whether the menu is open. Omit it for an uncontrolled menu. */
    open?: boolean;

    /** Called when the menu asks to open or close. */
    onOpenChange?: (open: boolean) => void;

    /** Extra class name on the panel. */
    className?: string;

    /**
     * The panel's content: `MenuItem`s or any other content.
     * @param close - Closes the menu and returns focus to the trigger; `close(false)` leaves focus where it is.
     */
    children: (close: CloseMenu) => ReactNode;
}

const overlayZIndex = (nearestDialogZIndex: string | null) =>
    nearestDialogZIndex === null ? 'var(--cratis-z-index-overlay)' : zIndexAboveDialog(nearestDialogZIndex, OVERLAY_OFFSET);

const menuDescriptor = describeComponent<MenuProps>('Menu', [
    { name: 'label', label: 'Label', type: 'string', description: 'Accessible name of the panel.' },
    { name: 'side', label: 'Side', type: 'enum', values: ['right', 'below'] satisfies MenuSide[], defaultValue: 'below' },
]);

/**
 * An anchored popover that opens from a trigger. It portals out of clipping and scrolling parents, stays in
 * the viewport, flips above the trigger when there is no room below, and closes on Escape, an outside press
 * or its `close` action.
 */
export const Menu = (incoming: MenuProps) => {
    const [presented, marker] = useComponentPresentation(menuDescriptor, incoming);
    const {
        label,
        trigger,
        side = 'below',
        align = 'start',
        width,
        role = 'menu',
        open,
        onOpenChange,
        className,
        children,
    } = presented;
    const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
    const isOpen = open ?? uncontrolledOpen;
    const panelId = useId();
    const triggerRef = useRef<HTMLElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const focused = useRef(false);
    const nearestDialogZIndex = useNearestDialogZIndex();
    const { resolvedAnchor, portalContainer } = usePortalTarget(triggerRef);
    const focusReturn = useFocusReturn(isOpen, triggerRef);

    const setOpen = useCallback((next: boolean) => {
        if (open === undefined) setUncontrolledOpen(next);
        onOpenChange?.(next);
    }, [open, onOpenChange]);

    const close = useCallback<CloseMenu>((restoreFocus = true) => {
        focusReturn.skipNext(!restoreFocus);
        setOpen(false);
    }, [focusReturn, setOpen]);

    const triggerRefCallback = useCallback((element: HTMLElement | null) => {
        triggerRef.current = element;
    }, []);

    const outsidePress = useOutsidePress(isOpen, [panelRef, triggerRef], () => close(false));

    const rendered = isOpen && portalContainer !== null && resolvedAnchor?.anchor === triggerRef.current;
    const placement = useAnchoredPosition({
        isOpen: rendered,
        side,
        align,
        triggerRef,
        panelRef,
        portalContainer,
    });

    useEffect(() => {
        if (!rendered || placement === null) {
            if (!rendered) focused.current = false;
            return;
        }
        if (focused.current) return;
        focused.current = true;
        const panel = panelRef.current;
        if (!panel) return;
        const target = role === 'menu' ? menuItemsOf(panel)[0] : tabbablesOf(panel)[0];
        (target ?? panel).focus({ preventScroll: true });
    }, [rendered, placement, role]);

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const panel = panelRef.current;
        // A nested menu's panel is portaled out of this one, but its events still bubble through the React tree.
        if (!panel || !panel.contains(event.target as Node)) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close();
        } else if (event.key === 'Tab' && role === 'menu') {
            event.preventDefault();
            close();
        } else if (event.key === 'Tab') {
            const target = cycledTabTarget(tabbablesOf(panel), document.activeElement, event.shiftKey);
            if (target) {
                event.preventDefault();
                target.focus();
            }
        } else if (role === 'menu') {
            const target = nextMenuItem(menuItemsOf(panel), document.activeElement, event.key);
            if (target) {
                event.preventDefault();
                target.focus();
            }
        }
    };

    const triggerProps: MenuTriggerProps = {
        ref: triggerRefCallback,
        onClick: () => setOpen(!isOpen),
        'aria-haspopup': role,
        'aria-expanded': isOpen,
        'aria-controls': panelId,
    };

    return (
        <>
            {trigger(triggerProps, isOpen)}
            {rendered && createPortal(
                <MenuContext.Provider value={close}>
                    <div
                        ref={panelRef}
                        id={panelId}
                        role={role}
                        aria-label={label}
                        tabIndex={-1}
                        className={['cratis-menu', className].filter(Boolean).join(' ')}
                        {...marker}
                        data-placement={placement?.placement}
                        onKeyDown={handleKeyDown}
                        {...outsidePress}
                        style={{
                            zIndex: overlayZIndex(nearestDialogZIndex),
                            left: placement?.left ?? 0,
                            top: placement?.top ?? 0,
                            width,
                            visibility: placement ? undefined : 'hidden',
                        }}
                    >
                        {children(close)}
                    </div>
                </MenuContext.Provider>,
                portalContainer,
            )}
        </>
    );
};
