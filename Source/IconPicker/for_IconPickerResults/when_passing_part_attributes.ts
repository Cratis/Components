// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { aBrowser, entries, renderResults, unmount, type ResultsInTheDom } from './given/results_in_the_dom';

describe('when passing part attributes', () => {
    let rendered: ResultsInTheDom;
    const part = (name: string) => rendered.container.querySelector<HTMLElement>(`[data-cratis-part="${name}"]`)!;

    beforeEach(async () => {
        rendered = await renderResults({
            status: 'loading',
            browser: aBrowser({ isGrouped: true, matchCount: 5, groups: [{ category: 'Places', entries: entries('Places', 5) }] }),
            compactGroupSize: 3,
            parts: {
                status: { className: 'own-status', title: 'Status title', role: 'note' },
                group: { className: 'own-group', title: 'Group title' },
                groupTitle: { className: 'own-group-title', title: 'Group title title', id: 'own-id' },
                showAll: { className: 'own-show-all', title: 'Show all title' },
                grid: { className: 'own-grid' },
            },
        });
    });

    afterEach(async () => {
        await unmount(rendered);
    });

    it.each([
        ['status', 'own-status', 'Status title'],
        ['group', 'own-group', 'Group title'],
        ['groupTitle', 'own-group-title', 'Group title title'],
        ['showAll', 'own-show-all', 'Show all title'],
    ])('should pass the %s attributes through', (name, className, title) => {
        part(name).classList.contains(className).should.be.true;
        part(name).getAttribute('title')!.should.equal(title);
    });
    it('should pass the grid part on to the grid', () => part('grid').classList.contains('own-grid').should.be.true);
    it('should keep its own status role', () => part('status').getAttribute('role')!.should.equal('status'));
    it('should keep its own group title id', () => part('groupTitle').id.should.not.equal('own-id'));
});
