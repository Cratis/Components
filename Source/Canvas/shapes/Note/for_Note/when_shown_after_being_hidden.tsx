// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { unmountPrimitive } from '../../../../Common/for_Primitives/given/a_primitive_dom';
import { mountNote } from './given/a_note';

describe('when a note is shown after being hidden', () => {
    let mounted: Awaited<ReturnType<typeof mountNote>>;
    let isLaidOut: boolean;
    let measurements: number;
    let notifyResize: ResizeObserverCallback;

    const fontSize = () => Number.parseFloat(mounted.element.querySelector<HTMLElement>('.canvas-note__text')!.style.fontSize);

    const setLaidOut = async (laidOut: boolean) => {
        isLaidOut = laidOut;
        const contentRect = laidOut ? new DOMRect(0, 0, 200, 160) : new DOMRect(0, 0, 0, 0);
        // SAFETY: the note reads only `contentRect` from the entry and never uses the observer argument.
        await act(async () => notifyResize([{ contentRect } as ResizeObserverEntry], {} as ResizeObserver));
    };

    beforeEach(() => {
        measurements = 0;
        vi.stubGlobal('ResizeObserver', class {
            constructor(callback: ResizeObserverCallback) { notifyResize = callback; }
            observe() { /* jsdom has no layout; the spec reports sizes through setLaidOut. */ }
            unobserve() { /* Not used by the note. */ }
            disconnect() { /* Nothing to release. */ }
        });
        // An element without layout reports a scroll height of 0, whatever it contains.
        vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
            measurements++;
            return isLaidOut ? Number.parseFloat(this.style.fontSize) * 2 : 0;
        });
    });

    afterEach(async () => {
        await unmountPrimitive(mounted);
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('should fit the text as if it had mounted visible', async () => {
        isLaidOut = false;
        mounted = await mountNote();
        await setLaidOut(true);
        expect(fontSize()).to.be.within(67, 68);
    });

    it('should fit again after it has been hidden and shown', async () => {
        isLaidOut = true;
        mounted = await mountNote();
        await setLaidOut(false);
        measurements = 0;
        await setLaidOut(true);
        expect(measurements).to.be.greaterThan(0);
    });

    it('should not measure again when it mounted visible', async () => {
        isLaidOut = true;
        mounted = await mountNote();
        measurements = 0;
        await setLaidOut(true);
        expect(measurements).to.equal(0);
    });
});
