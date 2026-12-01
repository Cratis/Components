// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { Fragment, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { classNames } from '../ClassNames/classNames';
import type { MarkdownFormat } from './MarkdownFormat';
import type { MarkdownEditorLabels } from './MarkdownEditorLabels';
import type { MarkdownEditorParts } from './MarkdownEditorParts';
import { formatIcons } from './formatIcons';
import { formatShortcuts } from './formatShortcuts';

/** Props for {@link MarkdownToolbar}. */
export interface MarkdownToolbarProps {
    /** The formats to offer, in groups separated from each other. */
    formats: readonly (readonly MarkdownFormat[])[];

    /** The resolved labels. */
    labels: Required<MarkdownEditorLabels>;

    /** Whether the formats can be applied. */
    disabled: boolean;

    /** Applies a format to the writing area's selection. */
    onFormat: (format: MarkdownFormat) => void;

    /** Pass-through attributes for the toolbar and its buttons. */
    parts?: Pick<MarkdownEditorParts, 'toolbar' | 'format'>;
}

const shortcutFor = (format: MarkdownFormat) => {
    for (const [letter, shortcut] of formatShortcuts) {
        if (shortcut === format) return `Control+${letter.toUpperCase()} Meta+${letter.toUpperCase()}`;
    }
    return undefined;
};

const navigationKeys = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

type ToolbarParts = Pick<MarkdownEditorParts, 'toolbar' | 'format'>;

/** What every format button renders from. */
interface FormatButtonContext {
    parts: ToolbarParts | undefined;
    labels: Required<MarkdownEditorLabels>;
    disabled: boolean;
    current: number;
    buttonsRef: RefObject<(HTMLButtonElement | null)[]>;
    setFocusIndex: (index: number) => void;
    onFormat: (format: MarkdownFormat) => void;
}

/** The index a navigation key moves focus to, or undefined when the key does not navigate. */
const navigationTarget = (key: string, current: number, count: number) => {
    if (!navigationKeys.has(key) || count === 0) return undefined;
    if (key === 'Home') return 0;
    if (key === 'End') return count - 1;
    return (current + (key === 'ArrowRight' ? 1 : -1) + count) % count;
};

/** Where each group's buttons start in the flat list of buttons. */
const groupOffsets = (formats: MarkdownToolbarProps['formats']) =>
    formats.map((_, groupIndex) =>
        formats.slice(0, groupIndex).reduce((total, group) => total + group.length, 0),
    );

const renderFormatButton = (format: MarkdownFormat, index: number, context: FormatButtonContext) => {
    const { parts, labels, disabled, current, buttonsRef, setFocusIndex, onFormat } = context;
    return (
        <button
            key={format}
            {...parts?.format}
            ref={element => {
                buttonsRef.current[index] = element;
            }}
            type='button'
            className={classNames('cratis-markdown-editor__format', parts?.format?.className)}
            data-cratis-part='format'
            data-disabled={disabled || undefined}
            disabled={disabled}
            tabIndex={index === current ? 0 : -1}
            aria-label={labels[format]}
            aria-keyshortcuts={shortcutFor(format)}
            title={labels[format]}
            onMouseDown={event => event.preventDefault()}
            onFocus={() => setFocusIndex(index)}
            onClick={() => onFormat(format)}
        >
            <span className='cratis-markdown-editor__format-icon' aria-hidden='true'>
                {formatIcons[format]}
            </span>
        </button>
    );
};

const renderFormatGroup = (
    group: readonly MarkdownFormat[],
    groupIndex: number,
    offset: number,
    context: FormatButtonContext,
) => (
    <Fragment key={group.join('-')}>
        {groupIndex > 0 && <span className='cratis-markdown-editor__separator' aria-hidden='true' />}
        {group.map((format, formatIndex) => renderFormatButton(format, offset + formatIndex, context))}
    </Fragment>
);

/**
 * The formatting toolbar above the writing area. One Tab stop: the arrow keys, Home and End move
 * between the buttons, as the ARIA toolbar pattern describes. A button press never takes focus from
 * the writing area, so the selection it formats stays where it was.
 */
export const MarkdownToolbar = ({ formats, labels, disabled, onFormat, parts }: MarkdownToolbarProps) => {
    const flat = formats.flat();
    const [focusIndex, setFocusIndex] = useState(0);
    const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
    const current = Math.min(focusIndex, Math.max(flat.length - 1, 0));

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        parts?.toolbar?.onKeyDown?.(event);
        const next = navigationTarget(event.key, current, flat.length);
        if (next === undefined) return;
        event.preventDefault();
        setFocusIndex(next);
        buttonsRef.current[next]?.focus();
    };

    const offsets = groupOffsets(formats);
    const context: FormatButtonContext = { parts, labels, disabled, current, buttonsRef, setFocusIndex, onFormat };

    return (
        <div
            {...parts?.toolbar}
            role='toolbar'
            aria-label={labels.toolbar}
            className={classNames('cratis-markdown-editor__toolbar', parts?.toolbar?.className)}
            data-cratis-part='toolbar'
            onKeyDown={onKeyDown}
        >
            {formats.map((group, groupIndex) => renderFormatGroup(group, groupIndex, offsets[groupIndex], context))}
        </div>
    );
};
