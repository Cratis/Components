// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { renderSection, unmount, type SectionInTheDom } from './given/a_section_in_the_dom';

describe('when rendering', () => {
    let rendered: SectionInTheDom;

    afterEach(async () => {
        await unmount(rendered);
    });

    describe('without an active context', () => {
        beforeEach(async () => {
            rendered = await renderSection();
        });

        it('should activate the first context', () => rendered.context('draw').getAttribute('data-active')!.should.equal('true'));
        it('should select the first context', () => rendered.context('draw').getAttribute('data-selected')!.should.equal('true'));
        it('should leave the other context inactive', () => rendered.context('text').hasAttribute('data-active').should.be.false);
        it('should leave the other context unselected', () => rendered.context('text').hasAttribute('data-selected').should.be.false);
        it('should hide the other context from assistive technology', () =>
            rendered.context('text').getAttribute('aria-hidden')!.should.equal('true'));
        it('should make the other context inert', () => rendered.context('text').hasAttribute('inert').should.be.true);
        it('should keep the active context reachable', () => rendered.context('draw').getAttribute('aria-hidden')!.should.equal('false'));
        it('should keep the active context interactive', () => rendered.context('draw').hasAttribute('inert').should.be.false);
        it('should lay out vertically', () => rendered.section().getAttribute('data-orientation')!.should.equal('vertical'));
        it('should not be transitioning', () => rendered.section().hasAttribute('data-transitioning').should.be.false);
        it('should size itself to the active context', () => {
            rendered.section().style.width.should.equal('120px');
            rendered.section().style.height.should.equal('40px');
        });
    });

    describe('with an active context, an orientation and part attributes', () => {
        beforeEach(async () => {
            rendered = await renderSection({
                activeContext: 'text',
                orientation: 'horizontal',
                pt: {
                    root: { id: 'section', className: 'caller-section', style: { color: 'red' } },
                    context: { title: 'context', className: 'caller-context' },
                },
            });
        });

        it('should activate that context', () => rendered.context('text').getAttribute('data-active')!.should.equal('true'));
        it('should leave the first context inactive', () => rendered.context('draw').hasAttribute('data-active').should.be.false);
        it('should lay out horizontally', () => rendered.section().getAttribute('data-orientation')!.should.equal('horizontal'));
        it('should pass the root attributes through', () => rendered.section().id.should.equal('section'));
        it('should add the caller class to the root', () => rendered.section().classList.contains('caller-section').should.be.true);
        it('should keep the caller style on the root', () => rendered.section().style.color.should.equal('red'));
        it('should still size the root', () => rendered.section().style.width.should.equal('120px'));
        it('should pass the context attributes through', () => rendered.context('draw').getAttribute('title')!.should.equal('context'));
        it('should add the caller class to every context', () =>
            [rendered.context('draw'), rendered.context('text')].every(context => context.classList.contains('caller-context')).should.be.true);
    });
});
