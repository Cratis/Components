// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import type React from 'react';
import { useState, useCallback, useRef, useMemo } from 'react';
import type { Version } from './types';
import { ReadModelView } from './ReadModelView';
import { EventsView, SelectedEventSequenceNumbersContext } from './EventsView';
import { type TimeMachineLabels, timeMachineLabelsFor } from './TimeMachineLabels';
import { FaBoxArchive, FaList } from 'react-icons/fa6';
import { useFormattingLocale } from '../configuration/useFormattingLocale';
import { formatComponentsMessage } from '../Localization/formatComponentsMessage';
import { useWheelVersionNavigation } from './useWheelVersionNavigation';

enum ViewModes {
    ReadModel = 'ReadModel',
    Events = 'Events',
}

/** Props for the localized, keyboard-accessible event/read-model timeline. */
export interface TimeMachineProps {
    /** Ordered list of historical entity versions (snapshots) to scrub through. */
    versions: Version[];
    /**
     * Initial zero-based selected version. Changes after mount do not replace the component's
     * internal selection; observe user changes through {@link onVersionChange}.
     */
    currentVersionIndex?: number;
    /**
     * Invoked when the user selects a different version through the timeline, wheel gesture, or
     * previous/next buttons. Called immediately after the internal state changes.
     */
    onVersionChange?: (index: number) => void;
    /** Scroll sensitivity - higher values require more scrolling to change versions */
    scrollSensitivity?: number;
    /** Override any user-facing string (for localization). See {@link TimeMachineLabels}. */
    labels?: Partial<TimeMachineLabels>;
}

interface ViewButton {
    mode: ViewModes;
    label: string;
    icon: React.ReactNode;
}

function renderViewButton(
    { mode, label, icon }: ViewButton,
    viewMode: ViewModes,
    setViewMode: (mode: ViewModes) => void,
) {
    return (
        <button
            type='button'
            className={`view-button ${viewMode === mode ? 'active' : ''}`}
            onClick={() => setViewMode(mode)}
            aria-label={label}
            title={label}
            data-selected={viewMode === mode || undefined}
            data-pressed={viewMode === mode || undefined}
        >
            {icon}
        </button>
    );
}

function renderViewSwitcher(
    viewMode: ViewModes,
    setViewMode: (mode: ViewModes) => void,
    l: TimeMachineLabels,
) {
    return (
        <div className='view-switcher'>
            {renderViewButton(
                { mode: ViewModes.ReadModel, label: l.readModelView, icon: <FaBoxArchive aria-hidden='true' /> },
                viewMode,
                setViewMode,
            )}
            {renderViewButton(
                { mode: ViewModes.Events, label: l.eventsView, icon: <FaList aria-hidden='true' /> },
                viewMode,
                setViewMode,
            )}
        </div>
    );
}

function renderNavigation(
    selectedIndex: number,
    versionCount: number,
    onSelect: (index: number) => void,
    l: TimeMachineLabels,
) {
    const isFirst = selectedIndex === 0;
    const isLast = selectedIndex === versionCount - 1;
    return (
        <div className='navigation-controls'>
            <button
                type='button'
                className='nav-button prev'
                disabled={isFirst}
                onClick={() => onSelect(Math.max(0, selectedIndex - 1))}
                aria-label={l.previousVersion}
                data-disabled={isFirst || undefined}
            >
                ‹
            </button>
            <button
                type='button'
                className='nav-button next'
                disabled={isLast}
                onClick={() => onSelect(Math.min(versionCount - 1, selectedIndex + 1))}
                aria-label={l.nextVersion}
                data-disabled={isLast || undefined}
            >
                ›
            </button>
        </div>
    );
}

/**
 * A version slider/timeline component that lets a user scrub through historical snapshots
 * of an event-sourced entity. Supports two view modes: read-model snapshots (with a
 * fish-eye timeline and version cards) and a vertical event timeline. Built on top of
 * event-sourced read models.
 */
export const TimeMachine: React.FC<TimeMachineProps> = ({
    versions,
    currentVersionIndex = 0,
    onVersionChange,
    scrollSensitivity = 50,
    labels,
}) => {
    const { catalog } = useCratisComponentsConfig();
    const l = { ...timeMachineLabelsFor(catalog), ...labels };
    const [selectedIndex, setSelectedIndex] = useState(currentVersionIndex);
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
    const [isHoveringCard, setIsHoveringCard] = useState(false);
    const [viewMode, setViewMode] = useState<ViewModes>(ViewModes.ReadModel);
    const containerRef = useRef<HTMLDivElement>(null);

    const handleVersionSelect = useCallback(
        (index: number) => {
            setSelectedIndex(index);
            onVersionChange?.(index);
        },
        [onVersionChange],
    );

    const handleTimelineHover = useCallback((index: number | null) => {
        setHoveredIndex(index);
    }, []);

    // Handle trackpad two-finger scroll gesture
    useWheelVersionNavigation({
        containerRef,
        enabled: viewMode === ViewModes.ReadModel,
        isHoveringCard,
        versionCount: versions.length,
        selectedIndex,
        scrollSensitivity,
        onSelect: handleVersionSelect,
    });

    // Calculate the display index - either hovered or selected
    // (not used in this component; ReadModelView computes its own display index)
    void hoveredIndex;
    void selectedIndex;

    // Keep derived event collections stable across unrelated hover/view-mode renders.
    const allEvents = useMemo(
        () => versions.flatMap((version) => version.events || []),
        [versions],
    );
    const selectedEventSequenceNumbers = useMemo(
        () =>
            new Set(
                (versions[selectedIndex]?.events ?? []).map(
                    (event) => event.sequenceNumber,
                ),
            ),
        [selectedIndex, versions],
    );

    return (
        <div className='time-machine' ref={containerRef}>
            {/* View Switcher */}
            {renderViewSwitcher(viewMode, setViewMode, l)}

            {/* Render the appropriate view */}
            {viewMode === ViewModes.ReadModel ? (
                <ReadModelView
                    versions={versions}
                    selectedIndex={selectedIndex}
                    hoveredIndex={hoveredIndex}
                    onVersionSelect={handleVersionSelect}
                    onHoveringCardChange={setIsHoveringCard}
                    labels={l}
                />
            ) : (
                <SelectedEventSequenceNumbersContext.Provider
                    value={selectedEventSequenceNumbers}
                >
                    <EventsView events={allEvents} labels={l} />
                </SelectedEventSequenceNumbersContext.Provider>
            )}

            {/* Timeline - only show in ReadModel view */}
            {viewMode === ViewModes.ReadModel && (
                <Timeline
                    versions={versions}
                    selectedIndex={selectedIndex}
                    hoveredIndex={hoveredIndex}
                    onSelect={handleVersionSelect}
                    onHover={handleTimelineHover}
                />
            )}

            {/* Navigation arrows - only show in ReadModel view */}
            {viewMode === ViewModes.ReadModel &&
                renderNavigation(selectedIndex, versions.length, handleVersionSelect, l)}
        </div>
    );
};

interface TimelineProps {
    versions: Version[];
    selectedIndex: number;
    hoveredIndex: number | null;
    onSelect: (index: number) => void;
    onHover: (index: number | null) => void;
}

const Timeline: React.FC<TimelineProps> = ({
    versions,
    selectedIndex,
    hoveredIndex,
    onSelect,
    onHover,
}) => {
    const { formatLocale: locale } = useFormattingLocale();
    const { catalog } = useCratisComponentsConfig();

    const getMagnification = (index: number, hoverIdx: number | null): number => {
        if (hoverIdx === null) return 1;
        const distance = Math.abs(index - hoverIdx);
        // Fish-eye effect: items close to hover get magnified
        if (distance === 0) return 2.0;
        if (distance === 1) return 1.6;
        if (distance === 2) return 1.3;
        if (distance === 3) return 1.1;
        return 1;
    };

    const formatDate = (date: Date): string => {
        return date.toLocaleDateString(locale, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    };

    const formatTime = (date: Date): string => {
        return date.toLocaleTimeString(locale, {
            hour: 'numeric',
            minute: '2-digit',
        });
    };

    return (
        <div className='timeline'>
            <div className='timeline-track'>
                {versions.map((version, index) => {
                    const magnification = getMagnification(index, hoveredIndex);
                    const isSelected = index === selectedIndex;
                    const isHovered = index === hoveredIndex;

                    return (
                        <button
                            key={version.id}
                            type='button'
                            className={`timeline-entry ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''}`}
                            style={
                                {
                                    '--magnification': magnification,
                                } as React.CSSProperties
                            }
                            onMouseEnter={() => onHover(index)}
                            onMouseLeave={() => onHover(null)}
                            onFocus={() => onHover(index)}
                            onBlur={() => onHover(null)}
                            onClick={() => onSelect(index)}
                            aria-pressed={isSelected}
                            aria-label={formatComponentsMessage(catalog, 'components.timeMachine.versionTimestamp', {
                                date: formatDate(version.timestamp), time: formatTime(version.timestamp),
                            })}
                            data-selected={isSelected || undefined}
                            data-pressed={isSelected || undefined}
                        >
                            <div className='timeline-tick'></div>
                            <div className='timeline-label'>
                                <span className='timeline-date'>
                                    {formatDate(version.timestamp)}
                                </span>
                                <span className='timeline-time'>
                                    {formatTime(version.timestamp)}
                                </span>
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default TimeMachine;
