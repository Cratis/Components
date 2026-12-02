// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import React, {
    type ButtonHTMLAttributes,
    type HTMLAttributes,
    type ReactNode,
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';
import { useRovingTool } from '../Common/ToolbarRovingContext';
import { IconDisplay } from '../Common/Icon';
import type { Icon } from '../Common/Icon';
import { Tooltip } from '../Common/Tooltip';
import type { TooltipPosition } from '../Common/Tooltip';
import {
    ToolbarItemVisibilityProvider,
    useToolbarItemVisibility,
} from './ToolbarItemVisibilityContext';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';

/** Stable part attributes for {@link ToolbarFanOutItem}. */
export interface ToolbarFanOutParts {
    /** Fan-out composition root. */
    root?: HTMLAttributes<HTMLDivElement>;
    /** Native trigger button. */
    trigger?: ButtonHTMLAttributes<HTMLButtonElement>;
    /** Expanded tool panel. */
    panel?: HTMLAttributes<HTMLDivElement>;
}

/** Props for the {@link ToolbarFanOutItem} component. */
export interface ToolbarFanOutItemProps {
    /** React icon node or consumer-owned icon-font class for the trigger. */
    icon: Icon;

    /** Tooltip text shown when hovering over the trigger button. */
    tooltip: string;

    /** Position of the tooltip relative to the trigger button (default: 'right'). */
    tooltipPosition?: TooltipPosition;

    /** Direction the panel fans out from the trigger button (default: 'right'). */
    fanOutDirection?: 'right' | 'left' | 'up' | 'down';

    /** Extra class name for the fan-out root. */
    className?: string;

    /** Stable fan-out part attributes. */
    pt?: ToolbarFanOutParts;

    /** The toolbar items to render inside the fan-out panel. */
    children: ReactNode;
}

const toolbarFanOutItemDescriptor = describeComponent<ToolbarFanOutItemProps>('ToolbarFanOutItem', [
    { name: 'tooltip', label: 'Tooltip', type: 'string', description: 'Accessible name and tooltip text of the trigger.' },
    { name: 'tooltipPosition', label: 'Tooltip position', type: 'enum', values: ['top', 'right', 'bottom', 'left'] satisfies TooltipPosition[], defaultValue: 'right' },
    { name: 'fanOutDirection', label: 'Fan-out direction', type: 'enum', values: ['right', 'left', 'up', 'down'] satisfies NonNullable<ToolbarFanOutItemProps['fanOutDirection']>[], defaultValue: 'right' },
]);

/**
 * A settled panel has `clip-path: none`, which cannot interpolate — closing
 * straight from it would snap the panel shut instead of wiping it closed.
 * Put an equivalent inset back and let the browser observe it (the forced
 * reflow) before React removes the visible class, so the close transition
 * has an interpolable starting value.
 */
const restoreInterpolableClipPath = (panel: HTMLDivElement | null) => {
    if (!panel?.classList.contains('toolbar-fanout-panel--settled')) return;
    panel.style.setProperty('clip-path', 'inset(0 0 0 0 round 1rem)');
    panel.style.setProperty('transition', 'none');
    void panel.offsetWidth;
    panel.style.removeProperty('transition');
    panel.style.removeProperty('clip-path');
};

/** Whether the panel itself, not a nested element, finished its clip-path reveal. */
const isClipPathTransitionOf = (event: React.TransitionEvent<HTMLDivElement>, panel: HTMLDivElement | null) =>
    event.target === panel && event.propertyName === 'clip-path';

/**
 * A toolbar button that fans out a horizontal panel of sub-tool buttons when clicked.
 *
 * Place this inside a vertical {@link Toolbar}. When the button is clicked, a pill-shaped
 * panel slides out to the side (right by default) containing the provided children.
 * The panel animates in/out using a clip-path reveal transition.
 *
 * - Clicking the button again closes the panel
 * - Clicking anywhere outside the panel also closes it
 */
export const ToolbarFanOutItem = (incoming: ToolbarFanOutItemProps) => {
    const [presented, marker] = useComponentPresentation(toolbarFanOutItemDescriptor, incoming);
    const {
        icon,
        tooltip,
        tooltipPosition = 'right',
        fanOutDirection = 'right',
        className,
        pt,
        children,
    } = presented;
    const [isExpanded, setIsExpanded] = useState(false);
    const [isSettled, setIsSettled] = useState(false);
    const isToolbarItemVisible = useToolbarItemVisibility();
    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const rovingTrigger = useRovingTool<HTMLButtonElement>(pt?.trigger?.tabIndex, pt?.trigger?.onFocus);
    const rovingTriggerRef = rovingTrigger.ref;
    const setTriggerRef = useCallback((element: HTMLButtonElement | null) => {
        triggerRef.current = element;
        if (typeof rovingTriggerRef === 'function') rovingTriggerRef(element);
    }, [rovingTriggerRef]);
    const panelRef = useRef<HTMLDivElement>(null);
    const generatedPanelId = useId();
    const panelId = pt?.panel?.id ?? generatedPanelId;

    const collapse = useCallback(() => {
        restoreInterpolableClipPath(panelRef.current);
        setIsSettled(false);
        setIsExpanded(false);
    }, []);

    const handleToggle = () => {
        if (isExpanded) {
            collapse();
        } else {
            setIsExpanded(true);
        }
    };

    const handleTransitionEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
        if (isClipPathTransitionOf(event, panelRef.current) && isExpanded) {
            setIsSettled(true);
        }
    };

    // Close the fan-out when clicking outside
    useEffect(() => {
        if (!isExpanded) return;

        const handleClickOutside = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                collapse();
            }
        };

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            collapse();
            window.setTimeout(() => triggerRef.current?.focus(), 0);
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape, true);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape, true);
        };
    }, [isExpanded, collapse]);

    const activeClass = isExpanded ? 'toolbar-button--active' : '';
    const panelVisibleClass = isExpanded ? 'toolbar-fanout-panel--visible' : '';
    const panelSettledClass =
        isExpanded && isSettled ? 'toolbar-fanout-panel--settled' : '';
    const directionClass = `toolbar-fanout-panel--${fanOutDirection}`;

    return (
        <div
            {...pt?.root}
            className={`toolbar-fanout-item ${pt?.root?.className ?? ''} ${className ?? ''}`}
            data-cratis-part='fanout-root'
            {...marker}
            data-open={isExpanded || undefined}
            ref={containerRef}
        >
            <Tooltip
                content={tooltip}
                position={tooltipPosition}
                disabled={isExpanded || !isToolbarItemVisible}
            >
                <button
                    {...pt?.trigger}
                    tabIndex={rovingTrigger.tabIndex}
                    onFocus={rovingTrigger.onFocus}
                    ref={setTriggerRef}
                    type='button'
                    aria-label={tooltip}
                    aria-expanded={isExpanded}
                    aria-controls={panelId}
                    onClick={handleToggle}
                    className={`toolbar-button cratis:w-10 cratis:h-10 cratis:flex cratis:items-center cratis:justify-center cratis:rounded-lg cratis:cursor-pointer ${activeClass} ${pt?.trigger?.className ?? ''}`}
                    data-cratis-part='fanout-trigger'
                    data-open={isExpanded || undefined}
                >
                    <IconDisplay icon={icon} className='cratis:text-lg' />
                </button>
            </Tooltip>
            <div
                {...pt?.panel}
                id={panelId}
                role='group'
                aria-label={tooltip}
                ref={panelRef}
                className={`toolbar-fanout-panel ${directionClass} ${panelVisibleClass} ${panelSettledClass} ${pt?.panel?.className ?? ''}`}
                data-cratis-part='fanout-panel'
                data-expanded={isExpanded || undefined}
                data-open={isExpanded || undefined}
                data-direction={fanOutDirection}
                data-settled={isSettled || undefined}
                aria-hidden={!isExpanded}
                inert={!isExpanded}
                onTransitionEnd={handleTransitionEnd}
            >
                <ToolbarItemVisibilityProvider value={isExpanded && isToolbarItemVisible}>
                    {children}
                </ToolbarItemVisibilityProvider>
            </div>
        </div>
    );
};
