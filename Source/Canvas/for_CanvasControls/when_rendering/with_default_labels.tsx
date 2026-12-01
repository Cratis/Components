// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { describe, it } from 'vitest';
import { renderControls } from '../renderControls';

describe('when rendering controls with default labels', () => {
    const html = renderControls({ getZoom: () => 1.5 });

    it('should_name_the_zoom_buttons', () => {
        expect(html).to.contain('aria-label="Zoom Out"').and.contain('aria-label="Reset Zoom, 150%"').and.contain('aria-label="Zoom In"');
    });

    it('should_show_the_zoom_as_a_percentage', () => {
        expect(html).to.contain('150%');
    });

    it('should_not_render_the_minimap_toggle', () => {
        expect(html).not.to.contain('aria-label="Toggle minimap"');
    });

    it('should_not_render_the_help_button', () => {
        expect(html).not.to.contain('aria-label="Help"');
    });
});
