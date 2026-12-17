// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, useRef, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { canvasTransformActivity } from '../../../Canvas/canvasTransformActivity';
import { FloatingToolbar, type FloatingToolbarProps } from '../../FloatingToolbar';
import type { FloatingToolbarAction } from '../../FloatingToolbarAction';

/** A rectangle given as left, top, width and height. */
export type Box = [left: number, top: number, width: number, height: number];

/** A toolbar mounted into a real document inside a host item, with a button before and after the host. */
export interface FloatingToolbarInTheDom {
    container: HTMLDivElement;
    root: Root;
    /** Every event that reached the toolbar's React ancestors (`react:` prefix) or the page, as `type` or `type:key`, in order. */
    received: string[];
    /** Every action id pressed, in order. */
    pressed: string[];
    host: () => HTMLElement;
    before: () => HTMLButtonElement;
    after: () => HTMLButtonElement;
}

type ToolbarOptions = Partial<FloatingToolbarProps> & {
    /** The host item's rectangle. Defaults to a 100 by 50 item at 300, 200. */
    hostBox?: Box;
    /** Wraps the host in a clipping ancestor with this rectangle. */
    clipBox?: Box;
    /** Wraps the clipping ancestor in a further clipping ancestor with this rectangle. Requires `clipBox`. */
    outerClipBox?: Box;
    /** Renders the toolbar against a separate element placed at this rectangle instead of its host. */
    anchorBox?: Box;
};

const rectOf = ([left, top, width, height]: Box): DOMRect =>
    ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) });

const toolbarSize: Box = [0, 0, 200, 40];

/** Echoes the actions the specs press into `pressed`. */
export const defaultActions = (pressed: string[]): FloatingToolbarAction[] => [
    { id: 'copy', label: 'Copy', icon: <span>c</span>, onClick: () => pressed.push('copy') },
    { id: 'pin', label: 'Pin', icon: <span>p</span>, active: false, onClick: () => pressed.push('pin') },
    { id: 'locked', label: 'Locked', icon: <span>l</span>, disabled: true, onClick: () => pressed.push('locked') },
    { id: 'yellow', label: 'Yellow', swatch: '#facc15', active: true, separated: true, onClick: () => pressed.push('yellow') },
    { id: 'delete', label: 'Delete', icon: <span>d</span>, danger: true, onClick: () => pressed.push('delete') },
];

const eventTypes = ['pointerdown', 'mousedown', 'click', 'dblclick', 'keydown'];

const clipStyle = { overflowX: 'hidden', overflowY: 'hidden' } as const;
const clipped = (inner: ReactNode, outerClipBox: Box | undefined) =>
    outerClipBox ? <div data-testid='outer-clip' style={clipStyle}>{inner}</div> : inner;

const Host = ({ options, pressed, received, boxes }: { options: ToolbarOptions; pressed: string[]; received: string[]; boxes: Boxes }) => {
    const { hostBox, clipBox, outerClipBox, anchorBox, ...props } = options;
    // A host box set by an option wins; otherwise the box a spec moved the host to is kept across renders.
    if (hostBox) boxes.host = hostBox;
    else if (boxes.host[2] === 0) boxes.host = [300, 200, 100, 50];
    boxes.clip = clipBox;
    boxes.outerClip = outerClipBox;
    boxes.anchor = anchorBox;
    const anchorRef = useRef<HTMLDivElement | null>(null);
    const item = (
        <div data-testid='host'>
            <FloatingToolbar label='Item actions' actions={defaultActions(pressed)} track={canvasTransformActivity.subscribe} anchor={anchorBox ? anchorRef : undefined} {...props} />
        </div>
    );
    return (
        <div
            data-testid='ancestor'
            onPointerDown={() => received.push('react:pointerdown')}
            onMouseDown={() => received.push('react:mousedown')}
            onClick={() => received.push('react:click')}
            onDoubleClick={() => received.push('react:dblclick')}
            onKeyDown={event => received.push(`react:keydown:${event.key}`)}
        >
            <button type='button' data-testid='before'>Before</button>
            {clipBox ? clipped(<div data-testid='clip' style={clipStyle}>{item}</div>, outerClipBox) : item}
            {anchorBox && <div ref={anchorRef} data-testid='anchor' />}
            <button type='button' data-testid='after'>After</button>
        </div>
    );
};

interface Boxes { host: Box; clip?: Box; outerClip?: Box; anchor?: Box }

let removeListeners: (() => void) | undefined;
let restoreLayout: (() => void) | undefined;

const mockLayout = (boxes: Boxes) => {
    const original = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function getRect(this: Element) {
        const testId = this.getAttribute('data-testid');
        if (testId === 'host') return rectOf(boxes.host);
        if (testId === 'clip' && boxes.clip) return rectOf(boxes.clip);
        if (testId === 'outer-clip' && boxes.outerClip) return rectOf(boxes.outerClip);
        if (testId === 'anchor' && boxes.anchor) return rectOf(boxes.anchor);
        if (this.getAttribute('data-cratis-component') === 'FloatingToolbar') return rectOf(toolbarSize);
        return original.call(this);
    };
    restoreLayout = () => { Element.prototype.getBoundingClientRect = original; };
    return boxes;
};

/** Renders a toolbar with five actions: copy, pin (a toggle), a disabled one, a yellow swatch and delete. */
export const renderToolbar = async (options: ToolbarOptions = {}): Promise<FloatingToolbarInTheDom & { boxes: Boxes; rerender: () => Promise<void> }> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const boxes = mockLayout({ host: [0, 0, 0, 0] });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const pressed: string[] = [];
    const received: string[] = [];
    const render = () => act(async () => root.render(<Host options={options} pressed={pressed} received={received} boxes={boxes} />));
    await render();
    const record = (event: Event) => received.push(event.type === 'keydown' ? `keydown:${(event as KeyboardEvent).key}` : event.type);
    // The page's own listeners sit above React's root, where a toolbar that did not isolate its events would reach them.
    for (const type of eventTypes) document.addEventListener(type, record);
    removeListeners = () => { for (const type of eventTypes) document.removeEventListener(type, record); };
    return {
        container, root, received, pressed, boxes, rerender: render,
        host: () => container.querySelector<HTMLElement>('[data-testid="host"]')!,
        before: () => container.querySelector<HTMLButtonElement>('[data-testid="before"]')!,
        after: () => container.querySelector<HTMLButtonElement>('[data-testid="after"]')!,
    };
};

export const unmount = async (toolbar: FloatingToolbarInTheDom) => {
    await act(async () => toolbar.root.unmount());
    toolbar.container.remove();
    removeListeners?.();
    restoreLayout?.();
};

export const click = (element: Element) => act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
});

export const dispatch = (element: Element, type: string) => act(async () => {
    element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
});

export const press = (element: Element, key: string, init: KeyboardEventInit = {}) => act(async () => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
});

/** The toolbar, or null. */
export const toolbar = (): HTMLElement | null => document.body.querySelector('[data-cratis-component="FloatingToolbar"]');

export const button = (id: string): HTMLButtonElement => toolbar()!.querySelector<HTMLButtonElement>(`[data-action-id="${id}"]`)!;

export const buttons = (): HTMLButtonElement[] => Array.from(toolbar()!.querySelectorAll<HTMLButtonElement>('button[data-action-id]'));
