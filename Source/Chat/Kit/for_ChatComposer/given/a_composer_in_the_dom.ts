// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

/**
 * A composer mounted into a real document, together with what is needed to take it down again.
 */
export interface ComposerInTheDom {
    container: HTMLDivElement;
    root: Root;
}

/**
 * Renders an element into a real document.
 * @param element - The element to render.
 * @returns The mounted composer, to be passed to {@link unmount}.
 */
export const render = async (element: React.ReactElement): Promise<ComposerInTheDom> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (
        globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
        root.render(element);
    });

    return { container, root };
};

/**
 * Unmounts a composer rendered with {@link render} and removes its container.
 * @param composer - The mounted composer.
 */
export const unmount = async (composer: ComposerInTheDom) => {
    await act(async () => {
        composer.root.unmount();
    });
    composer.container.remove();
};

/**
 * Writes a value into a textarea the way typing does as far as React is concerned: through the
 * native value setter (so React's own value tracking notices the change) followed by an `input`
 * event.
 * @param textarea - The textarea to write into.
 * @param value - The text it should hold.
 */
export const typeInto = async (textarea: HTMLTextAreaElement, value: string) => {
    const setter = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value',
    )!.set!;
    await act(async () => {
        setter.call(textarea, value);
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
};

/**
 * An edit of a textarea as a browser carries it out.
 */
export interface Edit {
    /** The selection in place when the edit starts — what it replaces. */
    select: [start: number, end: number];

    /** The text the textarea holds once the edit is done. */
    value: string;

    /** Where the edit leaves the caret. */
    caret: number;

    /** Whether a `beforeinput` announces the edit while the selection is still in place. Defaults to true. */
    announced?: boolean;
}

/**
 * Edits a textarea the way a browser does: an optional `beforeinput` while the selection is still
 * in place, then the new value and caret, then an `input` event. Writing the value the textarea
 * already holds is reported like any other edit, as a paste of identical text is.
 * @param textarea - The textarea to edit.
 * @param change - The edit to carry out.
 */
export const edit = async (textarea: HTMLTextAreaElement, change: Edit) => {
    const setter = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value',
    )!.set!;
    await act(async () => {
        textarea.setSelectionRange(change.select[0], change.select[1]);
        if (change.announced ?? true) {
            textarea.dispatchEvent(new Event('beforeinput', { bubbles: true, cancelable: true }));
        }
        setter.call(textarea, change.value);
        textarea.setSelectionRange(change.caret, change.caret);
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
};

/**
 * Attempts an edit that something around the textarea cancels: the `beforeinput` is dispatched
 * with the selection in place and cancelled on its way up, so no `input` event follows.
 * @param textarea - The textarea the edit was aimed at.
 * @param select - The selection in place when the edit was attempted.
 */
export const attemptCancelledEdit = async (
    textarea: HTMLTextAreaElement,
    select: [start: number, end: number],
) => {
    const cancel = (event: Event) => event.preventDefault();
    document.addEventListener('beforeinput', cancel);
    await act(async () => {
        textarea.setSelectionRange(select[0], select[1]);
        textarea.dispatchEvent(new Event('beforeinput', { bubbles: true, cancelable: true }));
    });
    document.removeEventListener('beforeinput', cancel);
};

/**
 * Clicks an element.
 * @param element - The element to click.
 */
export const click = async (element: HTMLElement) => {
    await act(async () => {
        element.click();
    });
};

/**
 * Presses a key the way a keyboard does: a `keydown` followed by a `keyup` on the same element.
 * @param element - The element holding focus.
 * @param key - The `KeyboardEvent.key` value.
 * @returns Whether the `keydown` was left uncancelled.
 */
export const press = async (element: HTMLElement, key: string): Promise<boolean> => {
    let notCancelled = true;
    // Separate acts: a browser lets React commit the keydown before the keyup arrives.
    await act(async () => {
        notCancelled = element.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        );
    });
    await act(async () => {
        element.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    });
    return notCancelled;
};

/**
 * Places the caret and lets the composer read it, as a click into the text does.
 * @param textarea - The textarea to place the caret in.
 * @param position - The caret position.
 */
export const moveCaret = async (textarea: HTMLTextAreaElement, position: number) => {
    textarea.setSelectionRange(position, position);
    await click(textarea);
};
