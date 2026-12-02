// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, type RefObject } from 'react';
import type * as PIXI from 'pixi.js';
import { updateGroupBackgrounds as updateGroupBackgroundsExternal } from './groups';
import type { PivotRenderContext } from './PivotRenderContext';
import type { CardColors } from './constants';
import type { GroupingResult, LayoutResult } from '../../engine/types';
import type { ViewMode } from '../Toolbar';

const FADE_DURATION = 200; // ms

interface DrawRequest {
    groupsContainerRef: RefObject<PIXI.Container | null>;
    parentContainerRef: RefObject<HTMLDivElement | null>;
    pixiReady: boolean;
    grouping: GroupingResult;
    layout: LayoutResult;
    zoomLevel: number;
    cardColorsRef: RefObject<CardColors>;
    viewMode: ViewMode;
    needsRenderRef: RefObject<boolean>;
    appRef: RefObject<PIXI.Application | null>;
}

interface AlphaFade {
    start: number;
    target: number;
}

const renderStage = (app: PIXI.Application | null) => {
    app?.renderer?.render(app.stage);
};

/** Draws the group backgrounds and renders the stage, when both containers exist and Pixi is ready. */
const drawGroupBackgrounds = (request: DrawRequest) => {
    const groupsContainer = request.groupsContainerRef.current;
    const parentContainer = request.parentContainerRef.current;
    if (!groupsContainer || !parentContainer) return;
    if (!request.pixiReady) return;

    updateGroupBackgroundsExternal(
        groupsContainer,
        parentContainer,
        request.grouping,
        request.layout,
        request.zoomLevel,
        request.cardColorsRef.current,
        request.viewMode,
    );
    request.needsRenderRef.current = true;
    renderStage(request.appRef.current);
};

const alphaFadeFor = (groupsContainer: PIXI.Container, viewMode: ViewMode): AlphaFade => ({
    start: typeof groupsContainer.alpha === 'number' ? groupsContainer.alpha : 1,
    target: viewMode === 'grouped' ? 1 : 0,
});

/**
 * Eases the container alpha from start to target over the fade duration, one animation frame at a time.
 * @returns A function that cancels the fade.
 */
const animateAlpha = (groupsContainer: PIXI.Container, app: PIXI.Application, { start, target }: AlphaFade) => {
    const t0 = performance.now();
    let frame = 0;
    const step = () => {
        const u = Math.min(1, (performance.now() - t0) / FADE_DURATION);
        const eased = u * (2 - u);
        groupsContainer.alpha = start + (target - start) * eased;
        renderStage(app);
        if (u < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
};

/**
 * Fades the groups container towards the alpha of the view mode, snapping when it is already close.
 * @returns A function that cancels the running fade, if any.
 */
const fadeGroupsContainer = (groupsContainer: PIXI.Container, app: PIXI.Application, viewMode: ViewMode) => {
    const fade = alphaFadeFor(groupsContainer, viewMode);
    if (Math.abs(fade.start - fade.target) < 0.01) {
        groupsContainer.alpha = fade.target;
        return undefined;
    }
    return animateAlpha(groupsContainer, app, fade);
};

/**
 * Draws the group backgrounds when the layout, grouping or colors change, and fades them in and out
 * when switching between grouped and collection view.
 * @param context The props, stage, and colors.
 */
export const usePivotGroupBackgrounds = <TItem extends object>({
    props,
    stage,
    cardColorsRef,
    colorRevision,
}: PivotRenderContext<TItem>) => {
    const {
        layout,
        grouping,
        zoomLevel,
        viewMode,
        colorOverrides,
        containerRef: parentContainerRef,
    } = props;
    const { groupsContainerRef, appRef, needsRenderRef, pixiReady } = stage;

    // Update group backgrounds only when layout/grouping changes
    useEffect(() => {
        drawGroupBackgrounds({
            groupsContainerRef,
            parentContainerRef,
            pixiReady,
            grouping,
            layout,
            zoomLevel,
            cardColorsRef,
            viewMode,
            needsRenderRef,
            appRef,
        });
    }, [
        grouping,
        layout,
        zoomLevel,
        viewMode,
        pixiReady,
        colorOverrides,
        colorRevision,
        appRef,
        cardColorsRef,
        groupsContainerRef,
        needsRenderRef,
        parentContainerRef,
    ]);

    // Fade buckets background when switching view modes
    useEffect(() => {
        const gc = groupsContainerRef.current;
        const app = appRef.current;
        if (!gc || !app) return;
        return fadeGroupsContainer(gc, app, viewMode);
    }, [viewMode, appRef, groupsContainerRef]);
};
