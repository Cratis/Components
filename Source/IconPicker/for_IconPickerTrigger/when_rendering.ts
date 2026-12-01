// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { renderTrigger, selectedEntry, unmount, type TriggerInTheDom } from './given/a_trigger_in_the_dom';

describe('when rendering', () => {
    let rendered: TriggerInTheDom;

    afterEach(async () => {
        await unmount(rendered);
    });

    describe('a selection from a named library, named by its own label', () => {
        beforeEach(async () => {
            rendered = await renderTrigger({ entry: selectedEntry, providerName: 'Example Glyphs', describedBy: 'hint' });
        });

        it('should draw the preview as the glyph', () =>
            (rendered.part('glyph')!.querySelector('[data-glyph="example-glyphs/map"]') !== null).should.be.true);
        it('should hide the glyph from assistive technology', () => rendered.part('glyph')!.getAttribute('aria-hidden')!.should.equal('true'));
        it('should show the icon name', () => rendered.part('name')!.textContent!.should.equal('Map'));
        it('should give the name its id', () => rendered.part('name')!.id.should.equal('trigger-name'));
        it('should name the provider', () => rendered.part('provider')!.textContent!.should.equal('Example Glyphs'));
        it('should combine the label and the name', () => rendered.trigger().getAttribute('aria-label')!.should.equal('Icon: Map'));
        it('should not be labelled by another element', () => rendered.trigger().hasAttribute('aria-labelledby').should.be.false);
        it('should be described by the host', () => rendered.trigger().getAttribute('aria-describedby')!.should.equal('hint'));
        it('should not be marked read-only to assistive technology', () => rendered.trigger().hasAttribute('aria-disabled').should.be.false);
        it.each(['data-disabled', 'data-invalid', 'data-readonly', 'data-open', 'data-missing'])('should not carry %s', attribute => {
            rendered.trigger().hasAttribute(attribute).should.be.false;
        });
    });

    describe('nothing, named by a host element', () => {
        beforeEach(async () => {
            rendered = await renderTrigger({ labelledBy: 'host-label' });
        });

        it('should show the fallback name', () => rendered.part('name')!.textContent!.should.equal('Choose an icon'));
        it('should draw no glyph', () => rendered.part('glyph')!.childElementCount.should.equal(0));
        it('should not name a provider', () => (rendered.part('provider') === null).should.be.true);
        it('should be labelled by the host element and the name', () =>
            rendered.trigger().getAttribute('aria-labelledby')!.should.equal('host-label trigger-name'));
        it('should carry no label of its own', () => rendered.trigger().hasAttribute('aria-label').should.be.false);
    });

    describe('a missing selection', () => {
        beforeEach(async () => {
            rendered = await renderTrigger({ missing: true, fallbackName: 'retired-library / home' });
        });

        it('should show the fallback name', () => rendered.part('name')!.textContent!.should.equal('retired-library / home'));
        it('should draw a warning mark', () => (rendered.part('glyph')!.querySelector('svg') !== null).should.be.true);
        it('should carry the missing marker', () => rendered.trigger().getAttribute('data-missing')!.should.equal('true'));
    });

    describe('an open, invalid, read-only and disabled trigger', () => {
        beforeEach(async () => {
            rendered = await renderTrigger({ open: true, invalid: true, readOnly: true, disabled: true });
        });

        it('should be marked read-only to assistive technology', () => rendered.trigger().getAttribute('aria-disabled')!.should.equal('true'));
        it('should be disabled', () => rendered.trigger().disabled.should.be.true);
        it.each(['data-disabled', 'data-invalid', 'data-readonly', 'data-open'])('should carry %s', attribute => {
            rendered.trigger().getAttribute(attribute)!.should.equal('true');
        });
    });
});

describe.each(['trigger', 'glyph', 'name', 'provider'] as const)('when rendering with attributes for the %s', part => {
    let rendered: TriggerInTheDom;
    let element: HTMLElement;

    beforeEach(async () => {
        rendered = await renderTrigger({
            entry: selectedEntry,
            providerName: 'Example Glyphs',
            parts: { [part]: { className: 'caller-class', 'data-caller': 'passed' } },
        });
        element = rendered.part(part)!;
    });

    afterEach(async () => {
        await unmount(rendered);
    });

    it('should add the caller class', () => element.classList.contains('caller-class').should.be.true);
    it('should keep its own class alongside', () => element.classList.length.should.be.greaterThan(1));
    it('should pass the other attributes through', () => element.getAttribute('data-caller')!.should.equal('passed'));
});
