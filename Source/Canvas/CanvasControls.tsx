// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import React, { useEffect, useState } from 'react';
import { CanvasMinimap, CanvasMinimapHandle, MinimapItem } from './CanvasMinimap';
import { FaCircleQuestion, FaMap, FaMinus, FaPlus } from 'react-icons/fa6';

// How often the zoom-percentage label re-reads the live zoom. The canvas must not re-render during
// gestures, so the label polls the ref-backed value on a slow interval instead of receiving state.
const ZOOM_READOUT_POLL_MS = 200;

/** Overrides for the controls' button labels/tooltips. Any field left unset falls back to a literal
 *  English default - this library ships no i18n mechanism of its own, so a consumer that localizes
 *  passes its own translated strings through here. */
export interface CanvasControlsLabels {
    /** Tooltip for the minimap toggle button. */
    toggleMinimap?: string;
    /** Tooltip for the zoom-out button. */
    zoomOut?: string;
    /** Tooltip for the zoom-percentage button that resets zoom to 100%. */
    resetZoom?: string;
    /** Tooltip for the zoom-in button. */
    zoomIn?: string;
    /** Fallback tooltip for the help button, used when `helpTitle` is not supplied. */
    help?: string;
}

/** Replacements for the controls' button glyphs. Any field left unset keeps the built-in icon. Each
 *  replacement is rendered inside the button as-is, so it should be decorative (for example
 *  `aria-hidden`); the button's accessible name always comes from {@link CanvasControlsLabels}. */
export interface CanvasControlsIcons {
    /** Glyph for the minimap toggle button. */
    toggleMinimap?: React.ReactNode;
    /** Glyph for the zoom-out button. */
    zoomOut?: React.ReactNode;
    /** Glyph for the zoom-in button. */
    zoomIn?: React.ReactNode;
    /** Glyph for the help button. */
    help?: React.ReactNode;
}

/** Props for standalone or Canvas-integrated zoom/minimap/help controls. */
export interface CanvasControlsProps {
    /** Reads the live zoom factor — polled slowly so gestures never re-render the canvas. */
    getZoom: () => number;
    /** Increases the Canvas zoom. */
    onZoomIn: () => void;
    /** Decreases the Canvas zoom. */
    onZoomOut: () => void;
    /** Restores the product's default zoom. */
    onZoomReset: () => void;

    /** Whether the minimap toggle is available. */
    showMinimapToggle?: boolean;

    /** Ref used to update the standalone minimap viewport. */
    minimapRef?: React.RefObject<CanvasMinimapHandle | null>;
    /** World width represented by the minimap. */
    minimapWorldWidth?: number;
    /** World height represented by the minimap. */
    minimapWorldHeight?: number;

    /** Item rectangles rendered by the minimap. */
    minimapItems?: MinimapItem[];
    /** Requests a Canvas pan from minimap interaction. */
    onMinimapPan?: (pan: { x: number; y: number }) => void;

    /** Control-bar edge. Defaults to `'bottom-left'`. */
    placement?: 'bottom-left' | 'bottom-right';

    /** Invoked when the help button is clicked. When omitted, the help button is not rendered. */
    onHelp?: () => void;
    /** Tooltip for the help button. Falls back to `labels.help` and then a literal default. */
    helpTitle?: string;

    /** Overrides for the controls' button labels/tooltips. Unset fields fall back to literal English
     *  defaults. */
    labels?: CanvasControlsLabels;

    /** Replacements for the controls' button glyphs. Unset fields keep the built-in icons. */
    icons?: CanvasControlsIcons;

    /**
     * Whether the control bar steps aside by the host's viewport inset at its edge - the
     * `--canvas-viewport-left` custom property for the bottom-left placement and
     * `--canvas-viewport-right` for the bottom-right one. Defaults to `true`. Set it to `false` when
     * the host already shrinks or shifts the canvas itself by that inset, so the bar is not moved twice.
     */
    followViewportInsets?: boolean;

    /**
     * Renders a product-owned glass/acrylic surface behind the control bar. When omitted, nothing is
     * rendered there and the CSS-only `.canvas-controls-glass` / `.canvas-controls-glass--plain`
     * styling still applies: a plain, GPU-composited backdrop-filter pill. Ignored when
     * `disableGlass` is set.
     */
    glassSurface?: React.ReactNode;

    /** Optional product capture/compositor attribute placed on non-plain glass content. */
    contentCaptureAttribute?: string;

    /**
     * Disables the glass surface behind the control bar, falling back to a CSS backdrop-filter pill:
     * `glassSurface` is not rendered, and the product content marker is not set. A full-scene glass
     * capture can re-rasterize the content behind it on every interaction frame; on a very large
     * canvas that costs hundreds of ms and stalls pan/zoom, so large boards opt out.
     */
    disableGlass?: boolean;
}

const DEFAULT_LABELS: Readonly<Required<CanvasControlsLabels>> = {
    toggleMinimap: 'Toggle minimap',
    zoomOut: 'Zoom Out',
    resetZoom: 'Reset Zoom',
    zoomIn: 'Zoom In',
    help: 'Help',
};

const DEFAULT_ICONS: Readonly<Record<keyof CanvasControlsIcons, () => React.ReactNode>> = {
    toggleMinimap: () => <FaMap className='cratis:text-base' aria-hidden='true' />,
    zoomOut: () => <FaMinus className='cratis:text-base' aria-hidden='true' />,
    zoomIn: () => <FaPlus className='cratis:text-base' aria-hidden='true' />,
    help: () => <FaCircleQuestion className='cratis:text-base' aria-hidden='true' />,
};

/** The labels with every unset field filled in; the help title wins over the help label. */
function resolveLabels(labels: CanvasControlsLabels | undefined, helpTitle: string | undefined): Readonly<Required<CanvasControlsLabels>> {
    const label = (key: keyof CanvasControlsLabels) => labels?.[key] ?? DEFAULT_LABELS[key];
    return {
        toggleMinimap: label('toggleMinimap'),
        zoomOut: label('zoomOut'),
        resetZoom: label('resetZoom'),
        zoomIn: label('zoomIn'),
        help: helpTitle ?? label('help'),
    };
}

/** The replacement glyph for a button, or the built-in one when none is given. */
function resolveIcon(icons: CanvasControlsIcons | undefined, key: keyof CanvasControlsIcons): React.ReactNode {
    return icons?.[key] ?? DEFAULT_ICONS[key]();
}

// A host that overlays part of the canvas (a side panel, a drawer) publishes how far it reaches in
// through --canvas-viewport-left/right, and the bar steps aside by the inset at its own edge. A host
// that already moves the canvas out of the way turns this off, or the bar would move twice.
function controlBarPosition(placement: CanvasControlsProps['placement'], followViewportInsets: boolean): { alignClass: string; style: React.CSSProperties } {
    const edge = placement === 'bottom-right' ? 'right' : 'left';
    const inset = followViewportInsets ? `calc(1rem + var(--canvas-viewport-${edge}, 0px))` : '1rem';
    const transition = `${edge} 0.25s cubic-bezier(0.4, 0, 0.2, 1)`;
    return edge === 'right'
        ? { alignClass: 'cratis:items-end', style: { right: inset, transition } }
        : { alignClass: 'cratis:items-start', style: { left: inset, transition } };
}

// The content marker is only set when the glass surface exists: with the plain pill nothing refracts
// this subtree, and the marker would make every zoom-label update trigger a whole-page content-layer capture.
function glassAttributes(usesPlainSurface: boolean, contentCaptureAttribute: string | undefined): Record<string, string> {
    return {
        className: `canvas-controls-glass${usesPlainSurface ? ' canvas-controls-glass--plain' : ''}`,
        ...(!usesPlainSurface && contentCaptureAttribute ? { [contentCaptureAttribute]: 'true' } : {}),
    };
}

// Poll the live zoom for the readout — only this small component re-renders, never the canvas.
function useZoomReadout(getZoom: () => number): readonly [number, () => void] {
    const [displayZoom, setDisplayZoom] = useState(getZoom);

    useEffect(() => {
        const timer = setInterval(() => {
            setDisplayZoom((previous) => {
                const current = getZoom();
                return current === previous ? previous : current;
            });
        }, ZOOM_READOUT_POLL_MS);
        return () => clearInterval(timer);
    }, [getZoom]);

    return [displayZoom, () => setDisplayZoom(getZoom())];
}

/** Zoom, minimap, and optional help controls for a {@link Canvas}. */
export const CanvasControls: React.FC<CanvasControlsProps> = ({
    getZoom,
    onZoomIn,
    onZoomOut,
    onZoomReset,
    showMinimapToggle = false,
    minimapRef,
    minimapWorldWidth,
    minimapWorldHeight,
    minimapItems,
    onMinimapPan,
    placement = 'bottom-left',
    onHelp,
    helpTitle,
    labels,
    icons,
    followViewportInsets = true,
    glassSurface,
    contentCaptureAttribute,
    disableGlass = false,
}) => {
    const [minimapOpen, setMinimapOpen] = useState(false);
    const [displayZoom, refreshDisplayZoom] = useZoomReadout(getZoom);
    const { alignClass, style } = controlBarPosition(placement, followViewportInsets);
    const text = resolveLabels(labels, helpTitle);
    const usesPlainSurface = disableGlass || !glassSurface;

    return (
        <div
            className={`cratis:absolute cratis:bottom-4 ${alignClass} cratis:z-10 cratis:flex cratis:flex-col cratis:gap-2`}
            style={style}
            onPointerDown={(e) => e.stopPropagation()}
        >
            {/* Minimap panel — pops up above the bar */}
            {showMinimapToggle && minimapOpen && (
                <CanvasMinimap
                    ref={minimapRef}
                    worldWidth={minimapWorldWidth}
                    worldHeight={minimapWorldHeight}
                    items={minimapItems}
                    onRequestPan={onMinimapPan}
                />
            )}

            {/* Control bar - on a glass surface like every other toolbar (a cheap backdrop-filter pill on
                large boards, where a full-scene glass capture would stall interaction). */}
            <div {...glassAttributes(usesPlainSurface, contentCaptureAttribute)}>
                {!usesPlainSurface && glassSurface}
                <div className='canvas-controls-bar cratis:inline-flex cratis:flex-row cratis:items-center cratis:gap-1 cratis:px-2 cratis:py-1.5 cratis:rounded-2xl'>
                    {showMinimapToggle && (
                        <>
                            <button
                                type='button'
                                title={text.toggleMinimap}
                                aria-label={text.toggleMinimap}
                                className={`canvas-controls-icon-btn cratis:flex cratis:items-center cratis:justify-center cratis:w-9 cratis:h-9 cratis:rounded-lg cratis:cursor-pointer cratis:select-none${minimapOpen ? ' canvas-controls-icon-btn--active' : ''}`}
                                onClick={() => setMinimapOpen((v) => !v)}
                            >
                                {resolveIcon(icons, 'toggleMinimap')}
                            </button>
                            <span className='canvas-controls-separator' />
                        </>
                    )}

                    {/* Zoom controls */}
                    <button
                        type='button'
                        title={text.zoomOut}
                        aria-label={text.zoomOut}
                        className='canvas-controls-icon-btn cratis:flex cratis:items-center cratis:justify-center cratis:w-9 cratis:h-9 cratis:rounded-lg cratis:cursor-pointer cratis:select-none'
                        onClick={() => {
                            onZoomOut();
                            refreshDisplayZoom();
                        }}
                    >
                        {resolveIcon(icons, 'zoomOut')}
                    </button>
                    <button
                        type='button'
                        title={text.resetZoom}
                        aria-label={text.resetZoom}
                        onClick={() => {
                            onZoomReset();
                            refreshDisplayZoom();
                        }}
                        className='canvas-controls-zoom-btn cratis:flex cratis:items-center cratis:justify-center cratis:h-9 cratis:min-w-[3.25rem] cratis:px-1.5 cratis:rounded-lg cratis:text-xs cratis:font-semibold cratis:cursor-pointer cratis:select-none cratis:tabular-nums'
                    >
                        {Math.round(displayZoom * 100)}%
                    </button>
                    <button
                        type='button'
                        title={text.zoomIn}
                        aria-label={text.zoomIn}
                        className='canvas-controls-icon-btn cratis:flex cratis:items-center cratis:justify-center cratis:w-9 cratis:h-9 cratis:rounded-lg cratis:cursor-pointer cratis:select-none'
                        onClick={() => {
                            onZoomIn();
                            refreshDisplayZoom();
                        }}
                    >
                        {resolveIcon(icons, 'zoomIn')}
                    </button>

                    {/* Help - only where there is something to explain; a button that does nothing is worse than none. */}
                    {onHelp && (
                        <>
                            <span className='canvas-controls-separator' />
                            <button
                                type='button'
                                title={text.help}
                                aria-label={text.help}
                                className='canvas-controls-icon-btn cratis:flex cratis:items-center cratis:justify-center cratis:w-9 cratis:h-9 cratis:rounded-lg cratis:cursor-pointer cratis:select-none'
                                onClick={onHelp}
                            >
                                {resolveIcon(icons, 'help')}
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
