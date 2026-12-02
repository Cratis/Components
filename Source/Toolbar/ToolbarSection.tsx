// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import {
    Children,
    type CSSProperties,
    type HTMLAttributes,
    type MutableRefObject,
    type ReactElement,
    type ReactNode,
    isValidElement,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import type { ToolbarContextProps } from './ToolbarContext';
import { useToolbarSlot } from './ToolbarSlot';
import { ToolbarItemVisibilityProvider } from './ToolbarItemVisibilityContext';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';

/** Width/height transition duration used by the section resize animation (ms). */
const SECTION_TRANSITION_MS = 350;

/**
 * Renders the children of a single {@link ToolbarContext} together with any slot items
 * that have been registered under the context's `slotName`.
 *
 * Extracted into its own component so that the `useToolbarSlot` hook can be called
 * inside it — hooks cannot be called inside a callback or loop in the parent.
 */
const ContextRenderer = ({ children, slotName }: { children: ReactNode; slotName?: string }) => {
    const slotItems = useToolbarSlot(slotName ?? '');
    return (
        <>
            {children}
            {slotName && slotItems.length > 0 && slotItems}
        </>
    );
};

/** Stable part attributes for {@link ToolbarSection}. */
export interface ToolbarSectionParts {
    /** Animated section root. */
    root?: HTMLAttributes<HTMLDivElement>;
    /** One named context, with active state exposed through data attributes. */
    context?: HTMLAttributes<HTMLDivElement>;
}

/** Props for the {@link ToolbarSection} component. */
export interface ToolbarSectionProps {
    /**
     * The name of the currently active context.
     * Change this to trigger the fade-out / morph / fade-in animation.
     * Defaults to the first context if not specified.
     */
    activeContext?: string;

    /** {@link ToolbarContext} elements that define each context's toolbar items. */
    children: ReactNode;

    /** Layout direction matching the parent {@link Toolbar} (default: 'vertical'). */
    orientation?: 'vertical' | 'horizontal';

    /** Stable section and context attributes. */
    pt?: ToolbarSectionParts;
}

type SectionSize = { width: number; height: number };
type TimeoutRef = MutableRefObject<ReturnType<typeof setTimeout> | null>;
type ContextRefs = MutableRefObject<Map<string, HTMLDivElement | null>>;

const contextsIn = (children: ReactNode) =>
    Children.toArray(children).filter(
        (child): child is ReactElement<ToolbarContextProps> =>
            isValidElement(child) && typeof (child.props as ToolbarContextProps).name === 'string'
    );

// Default to the first context if activeContext is not provided
const effectiveContextOf = (activeContext: string | undefined, contexts: ReactElement<ToolbarContextProps>[]) =>
    activeContext ?? (contexts[0]?.props as ToolbarContextProps)?.name ?? '';

const clearPendingTimeout = (timeoutRef: TimeoutRef) => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
};

const trackContextChange = (
    effectiveContext: string,
    previousContextRef: MutableRefObject<string | null>,
    transitionTimeoutRef: TimeoutRef,
    setIsTransitioning: (isTransitioning: boolean) => void,
) => {
    if (previousContextRef.current === null) {
        previousContextRef.current = effectiveContext;
        return;
    }
    if (previousContextRef.current === effectiveContext) return;

    previousContextRef.current = effectiveContext;
    setIsTransitioning(true);

    clearPendingTimeout(transitionTimeoutRef);
    transitionTimeoutRef.current = setTimeout(() => {
        setIsTransitioning(false);
        transitionTimeoutRef.current = null;
    }, SECTION_TRANSITION_MS);
};

const observeMutations = (
    activeContextElement: HTMLDivElement,
    measure: () => void,
    mutationObserverRef: MutableRefObject<MutationObserver | null>,
) => {
    if (typeof MutationObserver === 'undefined') return;
    const mutationObserver = new MutationObserver(() => {
        measure();
    });
    mutationObserver.observe(activeContextElement, {
        childList: true,
        subtree: true,
        attributes: true,
    });
    mutationObserverRef.current = mutationObserver;
};

const observeActiveContext = (
    activeContextElement: HTMLDivElement | null | undefined,
    measure: () => void,
    resizeObserverRef: MutableRefObject<ResizeObserver | null>,
    mutationObserverRef: MutableRefObject<MutationObserver | null>,
) => {
    if (!activeContextElement || typeof ResizeObserver === 'undefined') {
        return;
    }

    measure();

    mutationObserverRef.current?.disconnect();
    resizeObserverRef.current?.disconnect();

    const observer = new ResizeObserver(() => {
        measure();
    });

    observer.observe(activeContextElement);
    resizeObserverRef.current = observer;

    observeMutations(activeContextElement, measure, mutationObserverRef);

    return () => {
        observer.disconnect();
        if (resizeObserverRef.current === observer) {
            resizeObserverRef.current = null;
        }

        mutationObserverRef.current?.disconnect();
        mutationObserverRef.current = null;
    };
};

const sectionClassName = (isTransitioning: boolean, root: HTMLAttributes<HTMLDivElement> | undefined) =>
    `toolbar-section ${isTransitioning ? 'toolbar-section--transitioning' : ''} ${root?.className ?? ''}`;

const sectionStyle = (root: HTMLAttributes<HTMLDivElement> | undefined, size: SectionSize | null): CSSProperties =>
    ({ ...root?.style, ...(size ? { width: size.width, height: size.height } : {}) });

const contextClassName = (flexClass: string, isActive: boolean, context: HTMLAttributes<HTMLDivElement> | undefined) =>
    `toolbar-context cratis:inline-flex ${flexClass} cratis:items-center cratis:gap-1 ${
        isActive ? 'toolbar-context--active' : 'toolbar-context--inactive'
    } ${context?.className ?? ''}`;

type ContextRendering = {
    effectiveContext: string;
    flexClass: string;
    contextRefs: ContextRefs;
    pt: ToolbarSectionParts | undefined;
};

const renderContext = (
    child: ReactElement<ToolbarContextProps>,
    { effectiveContext, flexClass, contextRefs, pt }: ContextRendering,
) => {
    const { name, children: contextChildren, slotName } = child.props as ToolbarContextProps;
    const isActive = name === effectiveContext;

    return (
        <div
            key={name}
            {...pt?.context}
            ref={(element) => { contextRefs.current.set(name, element); }}
            className={contextClassName(flexClass, isActive, pt?.context)}
            data-cratis-part='toolbar-context'
            data-context-name={name}
            data-active={isActive || undefined}
            data-selected={isActive || undefined}
            aria-hidden={!isActive}
            inert={!isActive}
        >
            <ToolbarItemVisibilityProvider value={isActive}>
                <ContextRenderer slotName={slotName}>
                    {contextChildren}
                </ContextRenderer>
            </ToolbarItemVisibilityProvider>
        </div>
    );
};

const toolbarSectionDescriptor = describeComponent<ToolbarSectionProps>('ToolbarSection', [
    { name: 'orientation', label: 'Orientation', type: 'enum', values: ['vertical', 'horizontal'] satisfies NonNullable<ToolbarSectionProps['orientation']>[], defaultValue: 'vertical' },
]);

/**
 * A section within a {@link Toolbar} that supports multiple named contexts.
 *
 * When {@link activeContext} changes:
 * - The current items fade out.
 * - The section smoothly morphs to the dimensions required by the new context.
 * - The new items fade in.
 *
 * Contexts are defined by placing {@link ToolbarContext} children inside this section.
 * Switching contexts only affects this section; other sections are unaffected.
 */
export const ToolbarSection = (incoming: ToolbarSectionProps) => {
    const [presented, marker] = useComponentPresentation(toolbarSectionDescriptor, incoming);
    const { activeContext, children, orientation = 'vertical', pt } = presented;
    const contextRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());
    const resizeObserverRef = useRef<ResizeObserver | null>(null);
    const mutationObserverRef = useRef<MutationObserver | null>(null);
    const transitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const previousContextRef = useRef<string | null>(null);
    const [size, setSize] = useState<SectionSize | null>(null);
    const [isTransitioning, setIsTransitioning] = useState(false);

    const contexts = contextsIn(children);

    const effectiveContext = effectiveContextOf(activeContext, contexts);

    const flexClass = orientation === 'horizontal' ? 'cratis:flex-row' : 'cratis:flex-col';

    /** Measure the given context's natural dimensions and update the section size. */
    const measureAndSetSize = useCallback((contextName: string) => {
        const ref = contextRefs.current.get(contextName);
        if (ref) {
            setSize({
                width: ref.offsetWidth,
                height: ref.offsetHeight,
            });
        }
    }, []);

    // Set the initial size synchronously before the first browser paint so there is no layout flash.
    // Empty dependency array is intentional: ongoing context changes are handled by the useEffect below.
    useLayoutEffect(() => {
        measureAndSetSize(effectiveContext);
    }, []); // run only on mount

    // Clip content only while the section is morphing between contexts so incoming
    // buttons do not float outside the current bounds during growth.
    useEffect(() => {
        trackContextChange(effectiveContext, previousContextRef, transitionTimeoutRef, setIsTransitioning);
    }, [effectiveContext]);

    // After a context switch, let the browser paint the opacity transition first,
    // then update the explicit size so the CSS width/height transition kicks in.
    useEffect(() => {
        measureAndSetSize(effectiveContext);
    }, [effectiveContext, measureAndSetSize]);

    // Keep section dimensions in sync when the active context's content changes size after render.
    useEffect(
        () =>
            observeActiveContext(
                contextRefs.current.get(effectiveContext),
                () => measureAndSetSize(effectiveContext),
                resizeObserverRef,
                mutationObserverRef,
            ),
        [effectiveContext, measureAndSetSize],
    );

    useEffect(() => () => {
        clearPendingTimeout(transitionTimeoutRef);
    }, []);

    return (
        <div
            {...pt?.root}
            className={sectionClassName(isTransitioning, pt?.root)}
            style={sectionStyle(pt?.root, size)}
            data-cratis-part='toolbar-section'
            {...marker}
            data-transitioning={isTransitioning || undefined}
            data-orientation={orientation}
        >
            {contexts.map((child) => renderContext(child, { effectiveContext, flexClass, contextRefs, pt }))}
        </div>
    );
};
