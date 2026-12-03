// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ComponentsCatalog } from '../Localization/ComponentsCatalog';
import { formatComponentsMessage } from '../Localization/formatComponentsMessage';

/**
 * User-facing strings for {@link TimeMachine} and its sub-views. Every field is
 * optional at the call site; pass a partial `labels` to override any (for
 * localization). Omitted fields use the catalog and then {@link defaultTimeMachineLabels} (English).
 */
export interface TimeMachineLabels {
    /** Accessible name for the read-model view toggle. */
    readModelView: string;
    /** Accessible name for the events view toggle. */
    eventsView: string;
    /** Accessible name for the previous-version control. */
    previousVersion: string;
    /** Accessible name for the next-version control. */
    nextVersion: string;
    /** Accessible name for the "show related events" control. */
    showRelatedEvents: string;
    /** Accessible name for the "show read-model snapshot" control. */
    showReadModelSnapshot: string;
    /** Accessible name for the "scroll to top" control. */
    scrollToTop: string;
    /** Accessible name for the "scroll to bottom" control. */
    scrollToBottom: string;
    /** Accessible name for the scrollable event timeline region. */
    eventTimelineRegion: string;
    /** Accessible name for a version's scrollable read-model snapshot region. */
    readModelSnapshotRegion: string;
    /** Title and accessible name for a version's scrollable related-events region. */
    relatedEventsRegion: string;
}

/** Catalog labels with built-in English fallback. */
export const timeMachineLabelsFor = (catalog?: ComponentsCatalog): TimeMachineLabels => ({
    readModelView: formatComponentsMessage(catalog, 'components.timeMachine.readModelView'),
    eventsView: formatComponentsMessage(catalog, 'components.timeMachine.eventsView'),
    previousVersion: formatComponentsMessage(catalog, 'components.timeMachine.previousVersion'),
    nextVersion: formatComponentsMessage(catalog, 'components.timeMachine.nextVersion'),
    showRelatedEvents: formatComponentsMessage(catalog, 'components.timeMachine.showRelatedEvents'),
    showReadModelSnapshot: formatComponentsMessage(catalog, 'components.timeMachine.showReadModelSnapshot'),
    scrollToTop: formatComponentsMessage(catalog, 'components.timeMachine.scrollToTop'),
    scrollToBottom: formatComponentsMessage(catalog, 'components.timeMachine.scrollToBottom'),
    eventTimelineRegion: formatComponentsMessage(catalog, 'components.timeMachine.eventTimelineRegion'),
    readModelSnapshotRegion: formatComponentsMessage(catalog, 'components.timeMachine.readModelSnapshotRegion'),
    relatedEventsRegion: formatComponentsMessage(catalog, 'components.timeMachine.relatedEventsRegion'),
});

/** English defaults for {@link TimeMachineLabels}. */
export const defaultTimeMachineLabels = timeMachineLabelsFor();
