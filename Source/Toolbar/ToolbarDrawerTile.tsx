// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useId, type ButtonHTMLAttributes, type DragEvent, type HTMLAttributes } from 'react';
import { IconDisplay } from '../Common/Icon';
import type { Icon } from '../Common/Icon';
import { useRovingTool } from '../Common/ToolbarRovingContext';
import { useToolbarDragContext, type ToolbarDragContextValue } from './ToolbarDragContext';
import { useToolbarDrawer, type ToolbarDrawerContextValue } from './ToolbarDrawerContext';

/** Props for the internal labeled tile rendered inside a drawer {@link ToolbarFolder}. */
export interface ToolbarDrawerTileProps {
    /** Always-visible label and accessible name. */
    title: string;
    /** Icon shown above the label. */
    icon?: Icon;
    /** Whether the tile is the active/selected one. */
    active?: boolean;
    /** Whether the tile is unavailable. */
    disabled?: boolean;
    /** Explanation of why the tile is unavailable. */
    disabledReason?: string;
    /** Whether the tile can be dragged. */
    draggable: boolean;
    /** Data delivered to drag callbacks and serialized onto the `DataTransfer`. */
    data?: unknown;
    /** Catalogue identity exposed as `data-item-id` so styling and tests can address one tile. */
    itemId?: string;
    /** Called when the tile is activated by pointer, Enter or Space. */
    onClick?: () => void;
    /** Called when a drag starts on the tile. */
    onDragStart?: (data: unknown, event: DragEvent<HTMLButtonElement>) => void;
    /** Called when a drag that started on the tile ends, whether dropped or cancelled. */
    onDragEnd?: (data: unknown, event: DragEvent<HTMLButtonElement>) => void;
    /** Extra class name for the native button. */
    className?: string;
    /** Attributes for the native button. */
    root?: ButtonHTMLAttributes<HTMLButtonElement>;
    /** Attributes for the icon wrapper. */
    iconPart?: HTMLAttributes<HTMLSpanElement>;
    /** Attributes for the label. */
    label?: HTMLAttributes<HTMLSpanElement>;
}

type ButtonPart = ButtonHTMLAttributes<HTMLButtonElement> | undefined;
type SpanPart = HTMLAttributes<HTMLSpanElement> | undefined;
type TileDragHandler = (event: DragEvent<HTMLButtonElement>) => void;

/** An icon is shown unless it is missing or an empty icon-font class. */
const resolveIcon = (icon: Icon | undefined): Icon | null =>
    icon !== undefined && icon !== null && (typeof icon !== 'string' || icon.length > 0) ? icon : null;

/** Only a disabled tile with a non-empty reason explains itself. */
const hasDisabledReason = (disabled: boolean | undefined, disabledReason: string | undefined) =>
    disabled === true && typeof disabledReason === 'string' && disabledReason.length > 0;

const withPartClassName = (base: string, part: SpanPart) => `${base} ${part?.className ?? ''}`;

/** What a tile class name is built from. */
interface TileClassNameSource {
    isDraggable: boolean;
    active: boolean | undefined;
    root: ButtonPart;
    className: string | undefined;
}

const tileClassName = ({ isDraggable, active, root, className }: TileClassNameSource) =>
    `toolbar-button toolbar-drawer-tile ${isDraggable ? 'toolbar-button--draggable' : ''} ${active ? 'toolbar-button--active' : ''} ${root?.className ?? ''} ${className ?? ''}`;

/** What describes a tile: its reason while it has one, otherwise the root part's own attributes. */
interface TileDescriptionSource {
    hasReason: boolean;
    reasonId: string;
    disabledReason: string | undefined;
    root: ButtonPart;
}

const tileDescription = ({ hasReason, reasonId, disabledReason, root }: TileDescriptionSource) =>
    hasReason
        ? { title: disabledReason, describedBy: reasonId }
        : { title: root?.title, describedBy: root?.['aria-describedby'] };

/** Everything the drag handlers of a tile report to. */
interface TileDragSource {
    isDraggable: boolean;
    data: unknown;
    drawer: ToolbarDrawerContextValue | null;
    dragContext: ToolbarDragContextValue;
    onDragStart: ToolbarDrawerTileProps['onDragStart'];
    onDragEnd: ToolbarDrawerTileProps['onDragEnd'];
}

interface TileDragHandlers {
    onDragStart?: TileDragHandler;
    onDragEnd?: TileDragHandler;
}

/** A tile that cannot drag gets no drag handlers at all. */
const tileDragHandlers = ({ isDraggable, data, drawer, dragContext, onDragStart, onDragEnd }: TileDragSource): TileDragHandlers => isDraggable ? ({
    onDragStart: (event) => {
        event.dataTransfer.setData('application/json', JSON.stringify(data ?? null));
        event.dataTransfer.effectAllowed = 'copy';
        drawer?.setDragging(true);
        onDragStart?.(data, event);
        dragContext.onItemDragStart?.(data, event);
    },
    onDragEnd: (event) => {
        drawer?.setDragging(false);
        onDragEnd?.(data, event);
    },
}) : {};

const renderTileIcon = (icon: Icon | null, iconPart: SpanPart) =>
    icon !== null && (
        <span
            aria-hidden='true'
            {...iconPart}
            className={withPartClassName('toolbar-drawer-tile__icon', iconPart)}
            data-cratis-part='toolbar-folder-tile-icon'
        >
            <IconDisplay icon={icon} className='cratis:text-2xl' />
        </span>
    );

const renderTileReason = (hasReason: boolean, reasonId: string, disabledReason: string | undefined) =>
    hasReason && (
        <span id={reasonId} className='toolbar-drawer-tile__reason'>
            {disabledReason}
        </span>
    );

/**
 * A labeled drawer tile: a prominent icon with an always-visible title.
 *
 * A disabled tile stays focusable and reports `aria-disabled` so assistive technology can still
 * read why it is unavailable; it neither activates nor drags.
 */
export const ToolbarDrawerTile = ({
    title,
    icon,
    active,
    disabled,
    disabledReason,
    draggable,
    data,
    itemId,
    onClick,
    onDragStart,
    onDragEnd,
    className,
    root,
    iconPart,
    label,
}: ToolbarDrawerTileProps) => {
    const dragContext = useToolbarDragContext();
    const drawer = useToolbarDrawer();
    const rovingTool = useRovingTool<HTMLButtonElement>(root?.tabIndex, root?.onFocus);
    const reasonId = useId();
    const isDraggable = draggable && !disabled;
    const hasReason = hasDisabledReason(disabled, disabledReason);
    const description = tileDescription({ hasReason, reasonId, disabledReason, root });
    const dragHandlers = tileDragHandlers({ isDraggable, data, drawer, dragContext, onDragStart, onDragEnd });

    return (
        <button
            aria-pressed={active}
            {...root}
            {...rovingTool}
            type='button'
            title={description.title}
            aria-disabled={disabled || undefined}
            aria-describedby={description.describedBy}
            onClick={disabled ? undefined : onClick}
            draggable={isDraggable}
            onDragStart={dragHandlers.onDragStart}
            onDragEnd={dragHandlers.onDragEnd}
            className={tileClassName({ isDraggable, active, root, className })}
            data-cratis-part='toolbar-folder-tile'
            data-item-id={itemId}
            data-disabled={disabled || undefined}
            data-active={active || undefined}
            data-selected={active || undefined}
        >
            {renderTileIcon(resolveIcon(icon), iconPart)}
            <span
                {...label}
                className={withPartClassName('toolbar-drawer-tile__label', label)}
                data-cratis-part='toolbar-folder-tile-label'
            >
                {title}
            </span>
            {renderTileReason(hasReason, reasonId, disabledReason)}
        </button>
    );
};
