// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { expect } from 'chai';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { CanvasControls } from '../CanvasControls';

describe('when zooming with the controls', () => {
    let container: HTMLDivElement;
    let root: Root;
    let zoom: number;
    let requests: string[];

    // The reset button's name carries the live zoom percentage after the label, so match by prefix.
    const button = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`)!;
    const click = (label: string) => act(() => button(label).click());

    beforeEach(() => {
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        zoom = 1;
        requests = [];
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        act(() => root.render(
            <CanvasControls
                getZoom={() => zoom}
                onZoomIn={() => { requests.push('in'); zoom = 2; }}
                onZoomOut={() => { requests.push('out'); zoom = 0.5; }}
                onZoomReset={() => { requests.push('reset'); zoom = 1; }}
            />,
        ));
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('should_show_the_zoom_after_zooming_in', () => {
        click('Zoom In');
        expect(button('Reset Zoom').textContent).to.equal('200%');
    });

    it('should_show_the_zoom_after_zooming_out', () => {
        click('Zoom Out');
        expect(button('Reset Zoom').textContent).to.equal('50%');
    });

    it('should_show_the_zoom_after_resetting', () => {
        click('Zoom In');
        click('Reset Zoom');
        expect(button('Reset Zoom').textContent).to.equal('100%');
    });

    it('should_request_each_zoom_change', () => {
        click('Zoom In');
        click('Zoom Out');
        click('Reset Zoom');
        expect(requests).to.deep.equal(['in', 'out', 'reset']);
    });
});
