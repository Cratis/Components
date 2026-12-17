// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { canvasTransformActivity } from '../../Canvas/canvasTransformActivity';
import { renderToolbar, toolbar, unmount, type FloatingToolbarInTheDom } from './given/a_floating_toolbar_in_the_dom';

describe('when placing', () => {
    let rendered: FloatingToolbarInTheDom & Awaited<ReturnType<typeof renderToolbar>>;

    afterEach(async () => unmount(rendered));

    // The jsdom window is 1024 by 768 and the toolbar measures 200 by 40 with an 8 pixel gap.
    const cases: Array<[string, Parameters<typeof renderToolbar>[0], { placement: string; left: string; top: string }]> = [
        ['above and centred on the host by default', {}, { placement: 'above', left: '250px', top: '152px' }],
        ['below the host when there is no room above', { hostBox: [300, 20, 100, 50] }, { placement: 'below', left: '250px', top: '78px' }],
        ['below the host when asked', { side: 'below' }, { placement: 'below', left: '250px', top: '258px' }],
        ['against the host start edge', { align: 'start' }, { placement: 'above', left: '300px', top: '152px' }],
        ['against the host end edge', { align: 'end' }, { placement: 'above', left: '200px', top: '152px' }],
        ['against the given anchor instead of the host', { anchorBox: [600, 400, 40, 40] }, { placement: 'above', left: '520px', top: '352px' }],
    ];

    for (const [name, options, expected] of cases) {
        it(`should sit ${name}`, async () => {
            rendered = await renderToolbar(options);
            toolbar()!.dataset.placement!.should.equal(expected.placement);
            toolbar()!.style.left.should.equal(expected.left);
            toolbar()!.style.top.should.equal(expected.top);
        });
    }

    it('should be visible while the host is in view', async () => {
        rendered = await renderToolbar();
        toolbar()!.style.visibility.should.equal('');
    });

    it('should hide while the host lies outside the area that clips it', async () => {
        rendered = await renderToolbar({ clipBox: [0, 0, 200, 150] });
        toolbar()!.style.visibility.should.equal('hidden');
    });

    it('should hide while only an outer clipping ancestor hides the host', async () => {
        rendered = await renderToolbar({ clipBox: [0, 0, 1000, 1000], outerClipBox: [0, 0, 200, 150] });
        toolbar()!.style.visibility.should.equal('hidden');
    });

    it('should show again when the outer clipping ancestor scrolls the host back into view', async () => {
        rendered = await renderToolbar({ clipBox: [0, 0, 1000, 1000], outerClipBox: [0, 0, 200, 150] });
        rendered.boxes.outerClip = [250, 150, 300, 200];
        await act(async () => canvasTransformActivity.notify());
        toolbar()!.style.visibility.should.equal('');
    });

    it('should follow the host when the canvas pans', async () => {
        rendered = await renderToolbar();
        rendered.boxes.host = [400, 300, 100, 50];
        await act(async () => canvasTransformActivity.notify());
        toolbar()!.style.left.should.equal('350px');
        toolbar()!.style.top.should.equal('252px');
    });

    it('should follow the host when its own re-render moves it', async () => {
        rendered = await renderToolbar();
        rendered.boxes.host = [100, 300, 100, 50];
        await rendered.rerender();
        toolbar()!.style.left.should.equal('50px');
    });
});
