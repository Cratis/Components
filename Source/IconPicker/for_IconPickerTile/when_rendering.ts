// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { anEntry, renderTile, unmount, type TileInTheDom } from './given/a_tile_in_the_dom';

describe('when rendering', () => {
    let rendered: TileInTheDom;

    afterEach(async () => {
        await unmount(rendered);
    });

    describe('a selected, deprecated icon from a named library', () => {
        beforeEach(async () => {
            rendered = await renderTile({
                entry: anEntry({ deprecated: true }),
                selected: true,
                allowed: true,
                providerName: 'Example Glyphs',
            });
        });

        it('should be an option', () => rendered.tile().getAttribute('role')!.should.equal('option'));
        it('should be marked selected', () => rendered.tile().getAttribute('aria-selected')!.should.equal('true'));
        it('should carry the selected marker', () => rendered.tile().getAttribute('data-selected')!.should.equal('true'));
        it('should not be marked unavailable', () => rendered.tile().hasAttribute('aria-disabled').should.be.false);
        it('should not carry the disabled marker', () => rendered.tile().hasAttribute('data-disabled').should.be.false);
        it('should carry the deprecated marker', () => rendered.tile().getAttribute('data-deprecated')!.should.equal('true'));
        it('should be titled by the name', () => rendered.tile().getAttribute('title')!.should.equal('Map'));
        it('should take the roving tab stop', () => rendered.tile().getAttribute('tabindex')!.should.equal('0'));
        it('should take the roving index marker', () => rendered.tile().getAttribute('data-roving-index')!.should.equal('4'));
        it('should draw the preview', () =>
            (rendered.tile().querySelector('[data-cratis-part="tileIcon"] [data-glyph="example-glyphs/map"]') !== null).should.be.true);
        it('should hide the preview from assistive technology', () =>
            rendered.tile().querySelector('[data-cratis-part="tileIcon"]')!.getAttribute('aria-hidden')!.should.equal('true'));
        it('should show the name', () =>
            rendered.tile().querySelector('[data-cratis-part="tileName"]')!.textContent!.should.equal('Map'));
        it('should name the provider', () =>
            rendered.tile().querySelector('[data-cratis-part="provider"]')!.textContent!.should.equal('Example Glyphs'));
        it('should flag it deprecated', () => rendered.tile().textContent!.should.contain('Retired icon'));
        it('should not flag it unavailable', () => rendered.tile().textContent!.should.not.contain('Not accepted here'));
        it('should show a check mark', () => (rendered.tile().querySelector(':scope > svg') !== null).should.be.true);
    });

    describe('an unselected, unavailable icon without a named library', () => {
        beforeEach(async () => {
            rendered = await renderTile({ entry: anEntry(), selected: false, allowed: false });
        });

        it('should be marked unselected', () => rendered.tile().getAttribute('aria-selected')!.should.equal('false'));
        it('should not carry the selected marker', () => rendered.tile().hasAttribute('data-selected').should.be.false);
        it('should be marked unavailable', () => rendered.tile().getAttribute('aria-disabled')!.should.equal('true'));
        it('should carry the disabled marker', () => rendered.tile().getAttribute('data-disabled')!.should.equal('true'));
        it('should not carry the deprecated marker', () => rendered.tile().hasAttribute('data-deprecated').should.be.false);
        it('should not name a provider', () => (rendered.tile().querySelector('[data-cratis-part="provider"]') === null).should.be.true);
        it('should not flag it deprecated', () => rendered.tile().textContent!.should.not.contain('Retired icon'));
        it('should flag it unavailable', () => rendered.tile().textContent!.should.contain('Not accepted here'));
        it('should show no check mark', () => (rendered.tile().querySelector(':scope > svg') === null).should.be.true);
    });
});

describe.each(['tile', 'tileIcon', 'tileName', 'provider'] as const)('when rendering with attributes for the %s', part => {
    let rendered: TileInTheDom;
    let element: Element;

    beforeEach(async () => {
        rendered = await renderTile({
            entry: anEntry(),
            selected: false,
            allowed: true,
            providerName: 'Example Glyphs',
            parts: { [part]: { className: 'caller-class', 'data-caller': 'passed' } },
        });
        element = rendered.container.querySelector(`[data-cratis-part="${part}"]`)!;
    });

    afterEach(async () => {
        await unmount(rendered);
    });

    it('should add the caller class', () => element.classList.contains('caller-class').should.be.true);
    it('should keep its own class alongside', () => element.classList.length.should.be.greaterThan(1));
    it('should pass the other attributes through', () => element.getAttribute('data-caller')!.should.equal('passed'));
});
