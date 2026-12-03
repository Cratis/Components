// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import type React from 'react';
import { useState } from 'react';
import type { Version } from './types';
import { type TimeMachineLabels, timeMachineLabelsFor } from './TimeMachineLabels';
import { Properties } from './Properties';
import { EventTimestamp } from './EventTimestamp';
import { FaArrowRotateLeft, FaArrowRotateRight } from 'react-icons/fa6';

/**
 * Props for {@link ReadModelView}.
 */
interface ReadModelViewProps {
    /** Ordered list of read-model versions to display. */
    versions: Version[];

    /** Index of the currently-selected (committed) version. */
    selectedIndex: number;

    /**
     * Index of the currently-hovered version, or `null` when nothing is hovered.
     * Used to preview a version without committing the selection.
     */
    hoveredIndex: number | null;

    /** Invoked when the user clicks a version card to select it. */
    onVersionSelect: (index: number) => void;

    /**
     * Invoked when the hover state over any card changes — true on enter,
     * false on leave. Lets the parent coordinate the surrounding chrome with
     * the hover state.
     */
    onHoveringCardChange: (isHovering: boolean) => void;

    /** Accessible-name overrides; defaults to English. See {@link TimeMachineLabels}. */
    labels?: TimeMachineLabels;
}

type FlipHandler = (event: React.MouseEvent<HTMLButtonElement>) => void;

/** The class names that tell the two faces of a version window apart. */
interface WindowFaceLayout {
    face: string;
    chrome: string;
    content: string;
}

const frontFaceLayout: WindowFaceLayout = {
    face: 'version-window-face version-window-face--front',
    chrome: 'window-chrome',
    content: 'window-content',
};

const backFaceLayout: WindowFaceLayout = {
    face: 'version-window-face version-window-face--back',
    chrome: 'window-chrome window-chrome--back',
    content: 'window-content window-content--events',
};

/** What one face of a version window shows. */
interface WindowFace {
    layout: WindowFaceLayout;
    title: React.ReactNode;
    flipLabel: string;
    regionLabel: string;
    isFlipped: boolean;
    onFlip: FlipHandler;
    children: React.ReactNode;
}

const renderWindowFace = ({ layout, title, flipLabel, regionLabel, isFlipped, onFlip, children }: WindowFace) => (
    <div className={layout.face}>
        <div className={layout.chrome}>
            <div className="window-controls">
                <span className="control close"></span>
                <span className="control minimize"></span>
                <span className="control maximize"></span>
            </div>
            <div className="window-title">{title}</div>
            <div className="window-actions">
                <button
                    type="button"
                    className="window-flip-button"
                    onClick={onFlip}
                    aria-label={flipLabel}
                    aria-pressed={isFlipped}
                    data-pressed={isFlipped || undefined}
                >
                    {isFlipped ? (
                        <FaArrowRotateLeft aria-hidden='true' />
                    ) : (
                        <FaArrowRotateRight aria-hidden='true' />
                    )}
                </button>
            </div>
        </div>
        <div
            className={layout.content}
            role="group"
            aria-label={regionLabel}
            tabIndex={0}
        >
            {children}
        </div>
    </div>
);

/** Only the active version prepares its events, so the windows behind it never show them all at once. */
const eventsFor = (version: Version, isActive: boolean) =>
    isActive && version.events?.length
        ? version.events.map(event => ({
            ...event,
            occurred: new Date(event.occurred)
        }))
        : [];

const renderEventList = (versionId: string, events: ReturnType<typeof eventsFor>) => (
    <div className="snapshot-event-list">
        {events.map((event, eventIndex) => (
            <div key={`${versionId}-${event.sequenceNumber ?? eventIndex}`} className="snapshot-event">
                <div className="snapshot-event-header">
                    <span className="snapshot-event-name">{event.type}</span>
                    <span className="snapshot-event-timestamp"><EventTimestamp date={event.occurred} /></span>
                </div>
                <Properties data={event.content} align="left" />
            </div>
        ))}
    </div>
);

const windowStyle = (depth: number) => ({
    '--depth': depth,
    '--z-offset': -depth * 150,
    '--scale': 1 - depth * 0.05,
    '--opacity': 1 - depth * 0.12,
} as React.CSSProperties);

/** Everything one version window needs to render itself. */
interface VersionWindow {
    version: Version;
    index: number;
    depth: number;
    isActive: boolean;
    isSelected: boolean;
    isFlipped: boolean;
    onFlip: FlipHandler;
    labels: TimeMachineLabels;
    onVersionSelect: (index: number) => void;
    onHoveringCardChange: (isHovering: boolean) => void;
}

const renderVersionWindow = ({
    version,
    index,
    depth,
    isActive,
    isSelected,
    isFlipped,
    onFlip,
    labels,
    onVersionSelect,
    onHoveringCardChange,
}: VersionWindow) => (
    <div
        key={version.id}
        className={`version-window ${isActive ? 'active' : ''} ${isFlipped ? 'flipped' : ''}`}
        style={windowStyle(depth)}
        onClick={() => onVersionSelect(index)}
        data-selected={isSelected || undefined}
        onMouseEnter={() => onHoveringCardChange(true)}
        onMouseLeave={() => onHoveringCardChange(false)}
    >
        <div className="version-window-inner">
            {renderWindowFace({
                layout: frontFaceLayout,
                title: version.label,
                flipLabel: labels.showRelatedEvents,
                regionLabel: labels.readModelSnapshotRegion,
                isFlipped,
                onFlip,
                children: version.content,
            })}
            {renderWindowFace({
                layout: backFaceLayout,
                title: labels.relatedEventsRegion,
                flipLabel: labels.showReadModelSnapshot,
                regionLabel: labels.relatedEventsRegion,
                isFlipped,
                onFlip,
                children: renderEventList(version.id, eventsFor(version, isActive)),
            })}
        </div>
    </div>
);

/** Only the shown version and the nine behind it are rendered. */
const isWithinView = (depth: number) => depth >= 0 && depth < 10;

/**
 * Visual representation of a read-model's version history as a row of
 * flippable "window" cards. Each card shows the read-model state at that
 * version on its front face and can be flipped to reveal additional metadata.
 *
 * Selection and hover are externally controlled so the parent {@link TimeMachine}
 * can synchronize the read-model view with the events timeline.
 *
 * @param props - {@link ReadModelViewProps}.
 */
export const ReadModelView: React.FC<ReadModelViewProps> = ({
    versions,
    selectedIndex,
    hoveredIndex,
    onVersionSelect,
    onHoveringCardChange,
    labels: explicitLabels,
}) => {
    const { catalog } = useCratisComponentsConfig();
    const labels = explicitLabels ?? timeMachineLabelsFor(catalog);
    const displayIndex = hoveredIndex ?? selectedIndex;
    const [flippedVersions, setFlippedVersions] = useState<ReadonlyMap<string, boolean>>(() => new Map());

    const toggleFlip = (id: string) => (event: React.MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        setFlippedVersions(previous => new Map(previous).set(id, !previous.get(id)));
    };

    return (
        <>
            {/* Starfield background */}
            <div className="time-machine-background">
                <div className="stars"></div>
                <div className="stars stars-2"></div>
                <div className="stars stars-3"></div>
            </div>

            {/* 3D Stacked Windows */}
            <div className="time-machine-viewport">
                <div className="windows-container">
                    {versions.map((version, index) => {
                        const depth = index - displayIndex;
                        if (!isWithinView(depth)) return null;

                        return renderVersionWindow({
                            version,
                            index,
                            depth,
                            isActive: index === displayIndex,
                            isSelected: index === selectedIndex,
                            isFlipped: flippedVersions.get(version.id) ?? false,
                            onFlip: toggleFlip(version.id),
                            labels,
                            onVersionSelect,
                            onHoveringCardChange,
                        });
                    })}
                </div>
            </div>
        </>
    );
};
