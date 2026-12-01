// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { aBrowser, entries, renderResults, unmount, type ResultsInTheDom } from './given/results_in_the_dom';

describe('when the catalog is not ready', () => {
    let rendered: ResultsInTheDom;

    afterEach(async () => {
        await unmount(rendered);
    });

    describe('and it is loading with icons already listed', () => {
        beforeEach(async () => {
            const matches = entries('Places', 2);
            rendered = await renderResults({ status: 'loading', browser: aBrowser({ isGrouped: false, matchCount: 2, matches }) });
        });

        it('should show one state', () => rendered.states().length.should.equal(1));
        it('should announce it politely', () => rendered.states()[0].getAttribute('role')!.should.equal('status'));
        it('should carry the loading marker', () => rendered.states()[0].getAttribute('data-loading')!.should.equal('true'));
        it('should say it is loading', () => rendered.states()[0].textContent!.should.equal('Still loading'));
        it('should keep listing the icons', () => rendered.grids().length.should.equal(1));
    });

    describe('and it failed with a reason', () => {
        beforeEach(async () => {
            rendered = await renderResults({ status: 'error', error: 'The network is down', browser: aBrowser({ matchCount: 3 }) });
        });

        it('should show one state', () => rendered.states().length.should.equal(1));
        it('should announce it as an alert', () => rendered.states()[0].getAttribute('role')!.should.equal('alert'));
        it('should not carry the loading marker', () => rendered.states()[0].hasAttribute('data-loading').should.be.false);
        it('should give the reason', () => rendered.states()[0].textContent!.should.equal('The network is down'));
    });

    describe('and it failed without a reason', () => {
        beforeEach(async () => {
            rendered = await renderResults({ status: 'error', browser: aBrowser({ matchCount: 3 }) });
        });

        it('should give the error label', () => rendered.states()[0].textContent!.should.equal('Loading failed'));
    });

    describe('and it is ready but empty', () => {
        beforeEach(async () => {
            rendered = await renderResults({ status: 'ready', totalCount: 0, browser: aBrowser() });
        });

        it('should show one state', () => rendered.states().length.should.equal(1));
        it('should announce it politely', () => rendered.states()[0].getAttribute('role')!.should.equal('status'));
        it('should say there is nothing to choose', () => rendered.states()[0].textContent!.should.equal('Nothing here'));
        it('should list no icons', () => rendered.grids().length.should.equal(0));
    });

    describe('and it is loading with nothing yet', () => {
        beforeEach(async () => {
            rendered = await renderResults({ status: 'loading', totalCount: 0, browser: aBrowser() });
        });

        it('should only say it is loading', () => rendered.states().map(state => state.textContent).should.deep.equal(['Still loading']));
    });
});
