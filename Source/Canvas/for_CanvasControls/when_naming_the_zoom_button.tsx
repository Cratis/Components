// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { describe, it } from 'vitest';
import { renderControls } from './renderControls';

const accessibleNameOfZoomButton = (html: string) =>
    /<button[^>]*aria-label="([^"]*)"[^>]*canvas-controls-zoom-btn/.exec(html)![1];

describe('when naming the zoom button', () => {
    it('should_contain_the_visible_zoom_text_in_the_default_name', () => {
        const html = renderControls({ getZoom: () => 1.5 });
        expect(accessibleNameOfZoomButton(html)).to.equal('Reset Zoom, 150%');
    });

    it('should_build_the_name_from_an_overridden_label', () => {
        const html = renderControls({ getZoom: () => 1, labels: { resetZoom: 'Actual size' } });
        expect(accessibleNameOfZoomButton(html)).to.equal('Actual size, 100%');
    });

    it('should_keep_the_tooltip_as_the_plain_label', () => {
        const html = renderControls({ getZoom: () => 1, labels: { resetZoom: 'Actual size' } });
        expect(html).to.contain('title="Actual size"');
    });
});
