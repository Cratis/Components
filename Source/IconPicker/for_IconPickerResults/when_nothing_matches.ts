// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { aBrowser, click, renderResults, unmount, type RecordingBrowser, type ResultsInTheDom } from './given/results_in_the_dom';

describe('when nothing matches', () => {
    let rendered: ResultsInTheDom;
    let browser: RecordingBrowser;

    beforeEach(async () => {
        browser = aBrowser({ query: '  ship  ', matchCount: 0, isFiltered: true });
        rendered = await renderResults({ browser });
    });

    afterEach(async () => {
        await unmount(rendered);
    });

    it('should show one state', () => rendered.states().length.should.equal(1));
    it('should announce it politely', () => rendered.states()[0].getAttribute('role')!.should.equal('status'));
    it('should name the trimmed search', () => rendered.states()[0].querySelector('span')!.textContent!.should.equal('Nothing for [ship]'));
    it('should offer to clear the filters', () => rendered.states()[0].querySelector('button')!.textContent!.should.equal('Start over'));
    it('should list no icons', () => rendered.grids().length.should.equal(0));

    describe('and the filters are cleared', () => {
        beforeEach(async () => {
            await click(rendered.states()[0].querySelector('button')!);
        });

        it('should lift the search and filters once', () => browser.resets.should.equal(1));
    });
});
