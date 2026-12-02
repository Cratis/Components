// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { Fragment, useCallback, useLayoutEffect, useMemo, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPosition } from '../Anchoring/useAnchoredPosition';
import { usePortalTarget } from '../Anchoring/usePortalTarget';
import { ToolbarFocusMode } from '../Common/ToolbarFocusMode';
import { ToolbarRovingContext } from '../Common/ToolbarRovingContext';
import { useToolbarKeyboardNavigation } from '../Common/useToolbarKeyboardNavigation';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';
import { useNearestDialogZIndex } from '../renderer/DialogStackContext';
import { OVERLAY_OFFSET, zIndexAboveDialog } from '../renderer/dialogStack';
import type { FloatingToolbarAction } from './FloatingToolbarAction';
import { FloatingToolbarButton } from './FloatingToolbarButton';
import type { FloatingToolbarAlign, FloatingToolbarSide } from './FloatingToolbarPlacement';
import { useFocusProxy } from './useFocusProxy';

/** Props for {@link FloatingToolbar}. */
export interface FloatingToolbarProps {
    /** The toolbar's accessible name. */
    label: string;

    /** The actions, in order. */
    actions: readonly FloatingToolbarAction[];

    /** The element the toolbar sits against. Defaults to the element the toolbar is rendered in. */
    anchor?: RefObject<HTMLElement | null>;

    /** Which side of the anchor the toolbar sits on. Defaults to `'above'`. */
    side?: FloatingToolbarSide;

    /** Which edge of the anchor the toolbar lines up with. Defaults to `'center'`. */
    align?: FloatingToolbarAlign;

    /**
     * Wakes the toolbar when the anchor moves without a re-render, such as a canvas pan or zoom. Call `update`
     * on every movement and return the function that unsubscribes. On a canvas pass `canvasTransformActivity.subscribe`.
     */
    track?: (update: () => void) => () => void;

    /** Extra class name on the toolbar. */
    className?: string;

    /** Extra content shown after the actions, such as a labelled button or a `Menu` trigger. */
    children?: ReactNode;
}

const GAP = 8;

const toolbarZIndex = (nearestDialogZIndex: string | null) =>
    nearestDialogZIndex === null ? 'calc(var(--cratis-z-index-dialog) - 1)' : zIndexAboveDialog(nearestDialogZIndex, OVERLAY_OFFSET);

const floatingToolbarDescriptor = describeComponent<FloatingToolbarProps>('FloatingToolbar', [
    { name: 'label', label: 'Label', type: 'string', description: 'Accessible name of the toolbar.' },
    { name: 'side', label: 'Side', type: 'enum', values: ['above', 'below'] satisfies FloatingToolbarSide[], defaultValue: 'above' },
    { name: 'align', label: 'Align', type: 'enum', values: ['start', 'center', 'end'] satisfies FloatingToolbarAlign[], defaultValue: 'center' },
]);

/**
 * A small toolbar of contextual actions that sits above the element it is rendered in, usually a selected
 * canvas item. It portals out of clipping parents, follows the anchor as the canvas pans and zooms (given `track`), stays at
 * a constant size, and keeps pointer and key presses from reaching the canvas below.
 */
export const FloatingToolbar = (incoming: FloatingToolbarProps) => {
    const [presented, marker] = useComponentPresentation(floatingToolbarDescriptor, incoming);
    const {
        label,
        actions,
        anchor,
        side = 'above',
        align = 'center',
        track,
        className,
        children,
    } = presented;
    const proxyRef = useRef<HTMLSpanElement | null>(null);
    const anchorElementRef = useRef<HTMLElement | null>(null);
    const commitListeners = useRef(new Set<() => void>());
    const nearestDialogZIndex = useNearestDialogZIndex();
    const { rootRef, onKeyDown, roving } = useToolbarKeyboardNavigation('horizontal', ToolbarFocusMode.SingleTabStop);
    const { resolvedAnchor, portalContainer } = usePortalTarget(proxyRef);

    // Declared before the position hook so the anchor is current when it measures.
    useLayoutEffect(() => {
        anchorElementRef.current = anchor?.current ?? proxyRef.current?.parentElement ?? null;
    });

    const rendered = portalContainer !== null && resolvedAnchor?.anchor === proxyRef.current;

    const subscribe = useCallback((onChange: () => void) => {
        commitListeners.current.add(onChange);
        const untrack = track?.(onChange);
        return () => {
            commitListeners.current.delete(onChange);
            untrack?.();
        };
    }, [track]);

    const placement = useAnchoredPosition({
        isOpen: rendered,
        side,
        align,
        triggerRef: anchorElementRef,
        panelRef: rootRef,
        portalContainer,
        offset: GAP,
        clip: true,
        subscribe,
    });

    // An anchor moved or resized by its host's re-render is followed on the commit that moved it.
    useLayoutEffect(() => {
        commitListeners.current.forEach(listener => listener());
    });

    const visible = placement !== null && placement.hidden !== true;
    const { onProxyFocus, onPanelKeyDown } = useFocusProxy(proxyRef, rootRef);
    const below = placement?.placement === 'below';
    const tools = useMemo(() => actions.map((action, index) => (
        <Fragment key={action.id}>
            {action.separated && index > 0 && <span role='separator' aria-orientation='vertical' className='cratis-floating-toolbar__separator' />}
            <FloatingToolbarButton action={action} below={below} />
        </Fragment>
    )), [actions, below]);

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        onPanelKeyDown(event);
        if (!event.defaultPrevented) onKeyDown(event);
        // Handled keys and Enter or Space are the toolbar's own; Escape and shortcuts still reach the host.
        if (event.defaultPrevented || event.key === 'Enter' || event.key === ' ') event.stopPropagation();
    };

    return (
        <>
            <span
                ref={proxyRef}
                className='cratis-floating-toolbar__proxy'
                tabIndex={visible ? 0 : -1}
                onFocus={onProxyFocus}
            />
            {rendered && createPortal(
                <div
                    ref={rootRef}
                    role='toolbar'
                    aria-label={label}
                    aria-orientation='horizontal'
                    className={['cratis-floating-toolbar', className].filter(Boolean).join(' ')}
                    {...marker}
                    data-placement={placement?.placement}
                    onPointerDown={event => event.stopPropagation()}
                    onMouseDown={event => event.stopPropagation()}
                    onClick={event => event.stopPropagation()}
                    onDoubleClick={event => event.stopPropagation()}
                    onKeyDown={handleKeyDown}
                    style={{
                        zIndex: toolbarZIndex(nearestDialogZIndex),
                        left: placement?.left ?? 0,
                        top: placement?.top ?? 0,
                        visibility: visible ? undefined : 'hidden',
                    }}
                >
                    <ToolbarRovingContext.Provider value={roving}>
                        {tools}
                        {children}
                    </ToolbarRovingContext.Provider>
                </div>,
                portalContainer,
            )}
        </>
    );
};
