// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { expect } from 'chai';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { CanvasControls } from '../CanvasControls';

describe('when toggling the minimap with the controls', () => {
    let container: HTMLDivElement;
    let root: Root;

    const minimap = () => container.querySelector('.canvas-minimap');
    const toggle = () => act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Toggle minimap"]')!.click());

    beforeEach(() => {
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        act(() => root.render(
            <CanvasControls
                getZoom={() => 1}
                onZoomIn={() => undefined}
                onZoomOut={() => undefined}
                onZoomReset={() => undefined}
                showMinimapToggle
            />,
        ));
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('should_start_with_the_minimap_closed', () => {
        expect(minimap()).to.equal(null);
    });

    it('should_open_the_minimap', () => {
        toggle();
        expect(minimap()).not.to.equal(null);
    });

    it('should_close_the_minimap_again', () => {
        toggle();
        toggle();
        expect(minimap()).to.equal(null);
    });
});
