// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { aBrowser, entries, renderResults, tilesIn, unmount, type ResultsInTheDom } from './given/results_in_the_dom';

describe('when listing matches', () => {
    let rendered: ResultsInTheDom;

    beforeEach(async () => {
        const matches = entries('Places', 5);
        rendered = await renderResults({
            browser: aBrowser({ isGrouped: false, matchCount: 5, matches, groups: [{ category: 'Places', entries: matches }] }),
            compactGroupSize: 3,
        });
    });

    afterEach(async () => {
        await unmount(rendered);
    });

    it('should show no state', () => rendered.states().length.should.equal(0));
    it('should list no groups', () => rendered.groups().length.should.equal(0));
    it('should list one grid', () => rendered.grids().length.should.equal(1));
    it('should label the grid by the title', () => rendered.grids()[0].getAttribute('aria-label')!.should.equal('Every icon'));
    it('should list every match', () => tilesIn(rendered.grids()[0]).should.equal(5));
});
