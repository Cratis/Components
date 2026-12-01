// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { anEntry, click, press, renderTile, unmount, type TileInTheDom } from './given/a_tile_in_the_dom';

describe('when activating', () => {
    let rendered: TileInTheDom;

    afterEach(async () => {
        await unmount(rendered);
    });

    describe('an allowed tile', () => {
        beforeEach(async () => {
            rendered = await renderTile({ entry: anEntry(), selected: false, allowed: true });
        });

        describe('by clicking', () => {
            beforeEach(async () => {
                await click(rendered.tile());
            });

            it('should choose its icon', () => rendered.chosen.map(entry => entry.key).should.deep.equal(['map']));
        });

        describe.each(['Enter', ' '])('by pressing "%s"', key => {
            let event: KeyboardEvent;

            beforeEach(async () => {
                event = await press(rendered.tile(), key);
            });

            it('should choose its icon', () => rendered.chosen.map(entry => entry.key).should.deep.equal(['map']));
            it('should keep the browser from acting on the key', () => event.defaultPrevented.should.be.true);
        });

        describe('by pressing another key', () => {
            let event: KeyboardEvent;

            beforeEach(async () => {
                event = await press(rendered.tile(), 'a');
            });

            it('should choose nothing', () => rendered.chosen.should.be.empty);
            it('should leave the key to the browser', () => event.defaultPrevented.should.be.false);
        });
    });

    describe('an unavailable tile', () => {
        beforeEach(async () => {
            rendered = await renderTile({ entry: anEntry(), selected: false, allowed: false });
        });

        describe('by clicking', () => {
            beforeEach(async () => {
                await click(rendered.tile());
            });

            it('should choose nothing', () => rendered.chosen.should.be.empty);
        });

        describe('by pressing "Enter"', () => {
            let event: KeyboardEvent;

            beforeEach(async () => {
                event = await press(rendered.tile(), 'Enter');
            });

            it('should choose nothing', () => rendered.chosen.should.be.empty);
            it('should still keep the browser from acting on the key', () => event.defaultPrevented.should.be.true);
        });
    });
});
