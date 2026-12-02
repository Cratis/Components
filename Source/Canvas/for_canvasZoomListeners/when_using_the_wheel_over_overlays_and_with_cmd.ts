// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { CanvasWithZoomListeners } from './a_canvas_with_zoom_listeners';

const scrollableOverlayIn = (parent: HTMLElement): HTMLElement => {
    const overlay = document.createElement('div');
    overlay.style.overflowY = 'auto';
    Object.defineProperty(overlay, 'scrollHeight', { value: 400 });
    Object.defineProperty(overlay, 'clientHeight', { value: 200 });
    parent.append(overlay);
    return overlay;
};

describe('when scrolling with the wheel over scrollable content inside the canvas', () => {
    let canvas: CanvasWithZoomListeners;
    let event: WheelEvent;

    beforeEach(() => {
        canvas = new CanvasWithZoomListeners();
        event = canvas.wheel(scrollableOverlayIn(canvas.container), { deltaX: 5, deltaY: 10, clientX: 300, clientY: 200 });
    });

    afterEach(() => canvas.dispose());

    it('should let the content scroll natively', () => event.defaultPrevented.should.be.false);
    it('should not pan the canvas', () => canvas.pan.should.deep.equal({ x: 0, y: 0 }));
    it('should not zoom the canvas', () => canvas.zoomTowards.mock.calls.length.should.equal(0));
});

describe('when pinching with ctrl wheel over scrollable content inside the canvas', () => {
    let canvas: CanvasWithZoomListeners;
    let event: WheelEvent;

    beforeEach(() => {
        canvas = new CanvasWithZoomListeners();
        event = canvas.wheel(scrollableOverlayIn(canvas.container), { ctrlKey: true, deltaY: -50, clientX: 300, clientY: 200 });
    });

    afterEach(() => canvas.dispose());

    it('should cancel the browser page zoom', () => event.defaultPrevented.should.be.true);
    it('should zoom the canvas once', () => canvas.zoomTowards.mock.calls.length.should.equal(1));
    it('should not pan the canvas', () => canvas.pan.should.deep.equal({ x: 0, y: 0 }));
});

describe('when zooming with cmd wheel over the canvas', () => {
    let canvas: CanvasWithZoomListeners;
    let event: WheelEvent;

    beforeEach(() => {
        canvas = new CanvasWithZoomListeners();
        event = canvas.wheel(canvas.container, { metaKey: true, deltaY: 50, clientX: 300, clientY: 200 });
    });

    afterEach(() => canvas.dispose());

    it('should cancel the browser page zoom', () => event.defaultPrevented.should.be.true);

    it('should zoom out towards the pointer relative to the canvas', () => {
        const [focusX, focusY, factor] = canvas.zoomTowards.mock.calls[0];
        focusX.should.equal(200);
        focusY.should.equal(150);
        factor.should.be.lessThan(1);
    });

    it('should zoom once, not again for the window-level listener', () => canvas.zoomTowards.mock.calls.length.should.equal(1));
    it('should not pan the canvas', () => canvas.pan.should.deep.equal({ x: 0, y: 0 }));
});

describe('when zooming with cmd wheel over floating content portalled outside the canvas', () => {
    let canvas: CanvasWithZoomListeners;
    let event: WheelEvent;

    beforeEach(() => {
        canvas = new CanvasWithZoomListeners();
        event = canvas.wheel(canvas.sibling, { metaKey: true, deltaY: -50, clientX: 300, clientY: 200 });
    });

    afterEach(() => canvas.dispose());

    it('should cancel the browser page zoom', () => event.defaultPrevented.should.be.true);
    it('should leave the zoom to the canvas listeners', () => canvas.zoomTowards.mock.calls.length.should.equal(0));
});

describe('when scrolling without ctrl over floating content portalled outside the canvas', () => {
    let canvas: CanvasWithZoomListeners;
    let event: WheelEvent;

    beforeEach(() => {
        canvas = new CanvasWithZoomListeners();
        event = canvas.wheel(canvas.sibling, { deltaX: 5, deltaY: 10, clientX: 300, clientY: 200 });
    });

    afterEach(() => canvas.dispose());

    it('should leave the scroll alone', () => event.defaultPrevented.should.be.false);
    it('should not pan the canvas', () => canvas.pan.should.deep.equal({ x: 0, y: 0 }));
});
