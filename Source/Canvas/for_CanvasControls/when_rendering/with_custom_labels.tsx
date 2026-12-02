// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { describe, it } from 'vitest';
import { renderControls } from '../renderControls';

const labels = { toggleMinimap: 'Map', zoomOut: 'Smaller', resetZoom: 'Actual size', zoomIn: 'Larger', help: 'Guide' };

describe('when rendering controls with custom labels', () => {
    const html = renderControls({ labels, showMinimapToggle: true, onHelp: () => undefined });
    const titled = renderControls({ labels, onHelp: () => undefined, helpTitle: 'Shortcuts' });

    it('should_name_every_button_from_the_labels', () => {
        for (const label of Object.values(labels)) {
            expect(html).to.contain(`title="${label}"`);
            expect(html).to.contain(label === labels.resetZoom ? `aria-label="${label}, 100%"` : `aria-label="${label}"`);
        }
    });

    it('should_prefer_the_help_title_over_the_help_label', () => {
        expect(titled).to.contain('aria-label="Shortcuts"').and.not.contain('aria-label="Guide"');
    });
});
