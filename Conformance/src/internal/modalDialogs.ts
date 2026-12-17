// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

const modalDialogs = new WeakSet<Element>();

/** True when the element is a modal dialog: `:modal` where the DOM supports it, else opened through the tracked `showModal()`. */
export const isModalDialog = (element: Element | null): boolean => {
    if (!element) return false;
    try {
        if (element.matches(':modal')) return true;
    } catch {
        // The DOM does not know the `:modal` selector; fall back to the tracked `showModal()` calls.
    }
    return modalDialogs.has(element);
};

/**
 * Records every dialog opened with `showModal()` while the run lasts, so a DOM without `:modal`
 * support still tells a modal dialog from a nonmodal `open` one. A DOM without `showModal()` gets a
 * stand-in that only sets `open`. Returns the function that restores the previous method.
 */
export const trackModalDialogs = (document: Document): (() => void) => {
    const dialogType = (document.defaultView as (Window & typeof globalThis) | null)?.HTMLDialogElement;
    if (!dialogType) return () => undefined;
    const prototype = dialogType.prototype;
    const original = Object.getOwnPropertyDescriptor(prototype, 'showModal');
    const native = prototype.showModal as (() => void) | undefined;
    prototype.showModal = function showModal(this: HTMLDialogElement) {
        if (native) native.call(this);
        else this.setAttribute('open', '');
        modalDialogs.add(this);
    };
    return () => {
        if (original) Object.defineProperty(prototype, 'showModal', original);
        else delete (prototype as { showModal?: unknown }).showModal;
    };
};
