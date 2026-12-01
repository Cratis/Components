// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ComposedRef } from 'storybook/manager-api';

export interface RendererSelection {
    readonly refId: string;
    readonly storyId: string;
    readonly viewMode: string;
    readonly preserved: boolean;
}

/** Removes Storybook Composition's ref prefix from the manager's selected story id. */
export const canonicalRendererStoryId = (storyId: string, refId: string | undefined) =>
    refId && storyId.startsWith(`${refId}_`) ? storyId.slice(refId.length + 1) : storyId;

type RendererIndex = NonNullable<ComposedRef['index']>;
type RendererIndexEntry = RendererIndex[string];

const preservedSelection = (
    refId: string,
    storyId: string,
    viewMode: string,
): RendererSelection => ({ refId, storyId, viewMode, preserved: true });

const isStoryOrDocs = (entry: RendererIndexEntry) =>
    entry.type === 'story' || entry.type === 'docs';

const firstEntryOfType = (index: RendererIndex, type: 'story' | 'docs') =>
    Object.values(index).find((entry) => entry.type === type);

const fallbackEntry = (index: RendererIndex, viewMode: string) => {
    const requestedType = viewMode === 'docs' ? 'docs' : 'story';
    return firstEntryOfType(index, requestedType) ?? firstEntryOfType(index, 'story');
};

const fallbackSelection = (
    refId: string,
    fallback: RendererIndexEntry,
): RendererSelection => ({
    refId,
    storyId: fallback.id,
    viewMode: fallback.type === 'docs' ? 'docs' : 'story',
    preserved: false,
});

/** Selects the same stable story id in another composed renderer when its index contains it. */
export const resolveRendererSelection = (
    storyId: string,
    viewMode: string,
    targetRefId: string,
    target: ComposedRef | undefined,
): RendererSelection | undefined => {
    if (!target) return undefined;
    if (!target.index) {
        return preservedSelection(targetRefId, storyId, viewMode);
    }
    const current = target.index[storyId];
    if (current && isStoryOrDocs(current)) {
        return preservedSelection(targetRefId, storyId, viewMode);
    }
    const fallback = fallbackEntry(target.index, viewMode);
    if (!fallback) return undefined;
    return fallbackSelection(targetRefId, fallback);
};
