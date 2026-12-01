// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { aBrowser, click, entries, renderResults, tilesIn, unmount, type RecordingBrowser, type ResultsInTheDom } from './given/results_in_the_dom';

describe('when browsing groups', () => {
    let rendered: ResultsInTheDom;
    let browser: RecordingBrowser;
    const title = (group: HTMLElement) => group.querySelector<HTMLElement>('[data-cratis-part="groupTitle"]')!;
    const showAll = (group: HTMLElement) => group.querySelector<HTMLElement>('[data-cratis-part="showAll"]');

    beforeEach(async () => {
        browser = aBrowser({
            isGrouped: true,
            matchCount: 7,
            groups: [
                { category: 'Places', entries: entries('Places', 5) },
                { category: '', entries: entries('Loose', 2) },
            ],
        });
        rendered = await renderResults({ browser, compactGroupSize: 3 });
    });

    afterEach(async () => {
        await unmount(rendered);
    });

    it('should show no state', () => rendered.states().length.should.equal(0));
    it('should list a group for each category', () => rendered.groups().length.should.equal(2));
    it('should list a grid for each group', () => rendered.grids().length.should.equal(2));
    it('should title a group by its category', () => title(rendered.groups()[0]).textContent!.should.equal('Places'));
    it('should title the group of icons with no category by the uncategorized label', () =>
        title(rendered.groups()[1]).textContent!.should.equal('Unsorted'));
    it('should label each group by its title', () =>
        rendered.groups().map(group => group.getAttribute('aria-labelledby')).should.deep.equal(rendered.groups().map(group => title(group).id)));
    it('should give each group its own title', () => (title(rendered.groups()[0]).id !== title(rendered.groups()[1]).id).should.be.true);
    it('should label each grid by its category name', () =>
        rendered.grids().map(grid => grid.getAttribute('aria-label')).should.deep.equal(['Places', 'Unsorted']));
    it('should list only the compact number of icons in an overflowing group', () => tilesIn(rendered.grids()[0]).should.equal(3));
    it('should list every icon in a group that fits', () => tilesIn(rendered.grids()[1]).should.equal(2));
    it('should offer the whole overflowing group', () => showAll(rendered.groups()[0])!.textContent!.should.equal('All 5'));
    it('should describe the offer by the group title', () =>
        showAll(rendered.groups()[0])!.getAttribute('aria-describedby')!.should.equal(title(rendered.groups()[0]).id));
    it('should not offer a group that fits', () => (showAll(rendered.groups()[1]) === null).should.be.true);

    describe('and the whole group is chosen', () => {
        beforeEach(async () => {
            await click(showAll(rendered.groups()[0])!);
        });

        it('should filter to the category', () => browser.chosenCategories.should.deep.equal(['Places']));
    });
});
