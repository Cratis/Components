// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type {
    ButtonHTMLAttributes,
    HTMLAttributes,
} from 'react';
import { IconDisplay } from '../Common/Icon';
import type { Icon } from '../Common/Icon';
import { Tooltip } from '../Common/Tooltip';
import type { TooltipPosition } from '../Common/Tooltip';
import { useToolbarDragContext, type ToolbarDragContextValue } from './ToolbarDragContext';
import { useToolbarDrawer } from './ToolbarDrawerContext';
import { ToolbarDrawerTile } from './ToolbarDrawerTile';
import { useToolbarFolderMode } from './ToolbarFolderContext';
import { useToolbarItemVisibility } from './ToolbarItemVisibilityContext';
import { useRovingTool } from '../Common/ToolbarRovingContext';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';

/** Stable part attributes for {@link ToolbarButton}. */
export interface ToolbarButtonParts {
    /** Native button root. */
    root?: ButtonHTMLAttributes<HTMLButtonElement>;
    /** Icon wrapper. */
    icon?: HTMLAttributes<HTMLSpanElement>;
    /** Text/title label wrapper. */
    label?: HTMLAttributes<HTMLSpanElement>;
}

/** Props for the {@link ToolbarButton} component. */
export interface ToolbarButtonProps {
    /** React icon node or consumer-owned icon-font class. Components installs no icon font. */
    icon?: Icon;

    /** Optional text-first content (for example `120%`); when non-empty it renders instead of {@link icon}. */
    text?: string;

    /** Title text shown when the user hovers over the button. */
    title: string;

    /** Whether the button is currently in the active/selected state. */
    active?: boolean;

    /** Callback invoked when the button is clicked. */
    onClick?: () => void;

    /** Position of the tooltip relative to the button (default: 'right'). */
    tooltipPosition?: TooltipPosition;

    /** Extra class name for the native button. */
    className?: string;

    /** Stable button part attributes. */
    pt?: ToolbarButtonParts;

    /**
     * Whether this button can be dragged onto a surface.
     * When omitted the value is inherited from the parent {@link Toolbar}'s `draggable` prop.
     */
    draggable?: boolean;

    /**
     * Optional data associated with this button for identification during drag &amp; drop.
     * The value is passed to {@link onDragStart} and serialised onto the HTML5
     * `DataTransfer` object as `application/json` so drop targets can read it.
     */
    data?: unknown;

    /**
     * Callback invoked when a drag operation starts on this button.
     * Receives the button's {@link data} and the originating drag event.
     */
    onDragStart?: (data: unknown, event: React.DragEvent<HTMLButtonElement>) => void;
}

const toolbarButtonDescriptor = describeComponent<ToolbarButtonProps>('ToolbarButton', [
    { name: 'title', label: 'Title', type: 'string', description: 'Accessible name and tooltip text.' },
    { name: 'text', label: 'Text', type: 'string', description: 'Text shown instead of the icon.' },
    { name: 'active', label: 'Active', type: 'boolean', defaultValue: false },
    { name: 'tooltipPosition', label: 'Tooltip position', type: 'enum', values: ['top', 'right', 'bottom', 'left'] satisfies TooltipPosition[], defaultValue: 'right' },
]);

type ComponentMarker = ReturnType<typeof useComponentPresentation>[1];

type ButtonPart = ButtonHTMLAttributes<HTMLButtonElement> | undefined;
type SpanPart = HTMLAttributes<HTMLSpanElement> | undefined;

const listLayoutClass = 'toolbar-button--list cratis:h-10 cratis:px-3 cratis:w-full cratis:flex cratis:items-center cratis:justify-start cratis:gap-2 cratis:rounded-lg cratis:cursor-pointer';
const tileLayoutClass = 'cratis:flex cratis:items-center cratis:justify-center cratis:rounded-lg cratis:cursor-pointer';
const textTileLayoutClass = `cratis:h-10 cratis:px-3 cratis:min-w-[4rem] ${tileLayoutClass}`;
const iconTileLayoutClass = `cratis:w-10 cratis:h-10 ${tileLayoutClass}`;

/** An icon is shown unless it is missing or an empty icon-font class. */
const resolveIcon = (icon: Icon | undefined): Icon | null =>
    icon !== undefined && icon !== null && (typeof icon !== 'string' || icon.length > 0) ? icon : null;

const hasVisibleText = (text: string | undefined): text is string => typeof text === 'string' && text.length > 0;

const withClassName = (base: string, className: string | undefined) => `${base} ${className ?? ''}`;

/** The button's own layout and state classes, followed by the root part's class name. */
const buttonClassName = (layoutClass: string, active: boolean | undefined, isDraggable: boolean, root: ButtonPart) =>
    withClassName(`toolbar-button ${layoutClass} ${active ? 'toolbar-button--active' : ''} ${isDraggable ? 'toolbar-button--draggable' : ''}`, root?.className);

const renderIcon = (icon: Icon | null, part: SpanPart, iconClassName: string) =>
    icon === null ? null : (
        <span
            {...part}
            className={part?.className}
            data-cratis-part='icon'
        >
            <IconDisplay icon={icon} className={iconClassName} />
        </span>
    );

const renderLabel = (part: SpanPart, labelClass: string, content: string) => (
    <span
        {...part}
        className={withClassName(labelClass, part?.className)}
        data-cratis-part='label'
    >
        {content}
    </span>
);

const startDrag = (
    event: React.DragEvent<HTMLButtonElement>,
    data: unknown,
    onDragStart: ToolbarButtonProps['onDragStart'],
    dragContext: ToolbarDragContextValue,
) => {
    event.dataTransfer.setData('application/json', JSON.stringify(data ?? null));
    event.dataTransfer.effectAllowed = 'copy';
    onDragStart?.(data, event);
    dragContext.onItemDragStart?.(data, event);
};

/** Reads the toolbar surroundings of a button, in the order the button has always read them. */
const useToolbarButtonSurroundings = (root: ButtonPart, draggable: boolean | undefined) => {
    const dragContext = useToolbarDragContext();
    const folderMode = useToolbarFolderMode();
    const isToolbarItemVisible = useToolbarItemVisibility();
    const rovingTool = useRovingTool<HTMLButtonElement>(root?.tabIndex, root?.onFocus);
    return {
        dragContext,
        isListMode: folderMode === 'list',
        isToolbarItemVisible,
        rovingTool,
        isDraggable: draggable ?? dragContext.draggable,
    };
};

const ToolbarButtonContent = ({
    marker,
    icon,
    text,
    title,
    active,
    onClick,
    tooltipPosition = 'right',
    draggable,
    data,
    onDragStart,
    className,
    pt,
}: ToolbarButtonProps & { marker: ComponentMarker }) => {
    const parts = pt ?? {};
    const { dragContext, isListMode, isToolbarItemVisible, rovingTool, isDraggable } = useToolbarButtonSurroundings(parts.root, draggable);

    const handleDragStart = (event: React.DragEvent<HTMLButtonElement>) => startDrag(event, data, onDragStart, dragContext);

    const resolvedIcon = resolveIcon(icon);
    const hasText = hasVisibleText(text);

    // List mode: icon + title label rendered side by side (no floating tooltip needed).
    const listContent = (
        <>
            {renderIcon(resolvedIcon, parts.icon, 'cratis:text-lg cratis:flex-shrink-0')}
            {renderLabel(parts.label, 'toolbar-button__label', title)}
        </>
    );
    const tileContent = hasText ? renderLabel(parts.label, 'toolbar-button__text', text) : renderIcon(resolvedIcon, parts.icon, 'cratis:text-lg');
    const tileLayoutClassName = hasText ? textTileLayoutClass : iconTileLayoutClass;

    const button = (
        <button
            aria-pressed={active}
            {...parts.root}
            {...rovingTool}
            type='button'
            aria-label={title}
            onClick={onClick}
            draggable={isDraggable}
            onDragStart={isDraggable ? handleDragStart : undefined}
            className={withClassName(buttonClassName(isListMode ? listLayoutClass : tileLayoutClassName, active, isDraggable, parts.root), className)}
            data-cratis-part='button'
            {...marker}
            data-active={active || undefined}
            data-selected={active || undefined}
        >
            {isListMode ? listContent : tileContent}
        </button>
    );

    if (isListMode) return button;

    return (
        <Tooltip
            content={title}
            position={tooltipPosition}
            disabled={!isToolbarItemVisible}
        >
            {button}
        </Tooltip>
    );
};

/**
 * An icon button with a tooltip, intended to be placed inside a {@link Toolbar}.
 * Uses the shared {@link Tooltip} component for consistent hover labels.
 *
 * Inside a drawer {@link ToolbarFolder} the button renders as a labeled tile instead, with its
 * `title` always visible, so a drawer can be composed from children as well as from `items`.
 */
export const ToolbarButton = (incoming: ToolbarButtonProps) => {
    const [props, marker] = useComponentPresentation(toolbarButtonDescriptor, incoming);
    const drawer = useToolbarDrawer();
    const dragContext = useToolbarDragContext();

    if (drawer === null) {
        return <ToolbarButtonContent {...props} marker={marker} />;
    }

    return (
        <ToolbarDrawerTile
            title={props.title}
            icon={props.icon}
            active={props.active}
            draggable={props.draggable ?? dragContext.draggable}
            data={props.data}
            onClick={props.onClick}
            onDragStart={props.onDragStart}
            className={props.className}
            root={{ ...props.pt?.root, ...(marker as ButtonHTMLAttributes<HTMLButtonElement>) }}
            iconPart={props.pt?.icon}
            label={props.pt?.label}
        />
    );
};
