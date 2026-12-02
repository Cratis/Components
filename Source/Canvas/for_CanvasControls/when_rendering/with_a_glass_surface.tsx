// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { describe, it } from 'vitest';
import { renderControls } from '../renderControls';

const glass = {
    glassSurface: <i data-surface='sample-glass' />,
    contentCaptureAttribute: 'data-sample-capture',
};

describe('when rendering controls with a glass surface', () => {
    const html = renderControls(glass);
    const disabled = renderControls({ ...glass, disableGlass: true });

    it('should_render_the_surface', () => {
        expect(html).to.contain('data-surface="sample-glass"');
    });

    it('should_mark_the_content_for_capture', () => {
        expect(html).to.contain('data-sample-capture="true"');
    });

    it('should_not_render_the_surface_when_glass_is_disabled', () => {
        expect(disabled).not.to.contain('data-surface');
    });

    it('should_not_mark_the_content_when_glass_is_disabled', () => {
        expect(disabled).not.to.contain('data-sample-capture');
    });
});
