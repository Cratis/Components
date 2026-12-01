// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import type { unstable_RendererContextValue } from '../RendererContext';
import type { unstable_SlotId } from '../slots';
import { FirstButton, FirstTooltip, LastButton } from '../for_resolution/testLibrary';
import { a_renderer_scope, aParentContext, parentLibrary, scopedLibrary } from './given/a_renderer_scope';

// SAFETY: The fixture deliberately steps outside the slot union to exercise runtime validation.
const unknownSlot = 'common.unknown' as unknown as unstable_SlotId;

describe('when scoping a library under a renderer', () => {
    let context: a_renderer_scope;
    let parent: unstable_RendererContextValue;

    beforeEach(async () => {
        context = new a_renderer_scope();
        parent = aParentContext();
        await context.mount({ use: scopedLibrary }, parent);
    });

    afterEach(async () => context.unmount());

    it('should render the content', () => context.html.should.equal('<span>scoped content</span>'));
    it('should give the content a context of its own', () => context.seen!.should.not.equal(parent));
    it('should freeze the context', () => Object.isFrozen(context.seen).should.be.true);
    it('should stack the scoped library on the parent layers', () =>
        context.seen!.layers.map(layer => layer.library).should.deep.equal([parentLibrary, scopedLibrary]));
    it('should freeze the stacked layers', () => Object.isFrozen(context.seen!.layers).should.be.true);
    it('should not limit the scoped layer to any slots', () => (context.seen!.layers[1].only === undefined).should.be.true);
    it('should resolve the scoped slot from the scoped library', () => context.seen!.slots['common.button']!.render.should.equal(LastButton));
    it('should resolve other slots through the parent', () => context.seen!.slots['common.tooltip']!.render.should.equal(FirstTooltip));
    it('should carry the parent library mode', () => context.seen!.libraryMode.should.equal('strict'));
    it('should carry the parent setup', () => context.seen!.rendererSetup.should.equal(parent.rendererSetup));
    it('should carry the parent diagnostic reporter', () => context.seen!.reportDiagnostic.should.equal(parent.reportDiagnostic));
    it('should carry the parent provider references', () => context.seen!.providerLibraryReferences.should.equal(parent.providerLibraryReferences));
    it('should report nothing', () => (parent.reportDiagnostic as unknown as { mock: { calls: unknown[] } }).mock.calls.length.should.equal(0));
});

describe('when scoping a library to some slots', () => {
    let context: a_renderer_scope;

    beforeEach(async () => {
        context = new a_renderer_scope();
        await context.mount({ use: scopedLibrary, only: ['common.tooltip'] }, aParentContext());
    });

    afterEach(async () => context.unmount());

    it('should limit the scoped layer to those slots', () => [...context.seen!.layers[1].only!].should.deep.equal(['common.tooltip']));
    it('should resolve slots outside them through the parent', () => context.seen!.slots['common.button']!.render.should.equal(FirstButton));
});

describe('when scoping a composition of libraries', () => {
    let context: a_renderer_scope;

    beforeEach(async () => {
        context = new a_renderer_scope();
        await context.mount({ use: [parentLibrary, scopedLibrary] }, aParentContext());
    });

    afterEach(async () => context.unmount());

    it('should stack one composed layer', () => context.seen!.layers.length.should.equal(2));
    it('should let the last library win', () => context.seen!.slots['common.button']!.render.should.equal(LastButton));
    it('should keep slots only the first library offers', () => context.seen!.slots['common.tooltip']!.render.should.equal(FirstTooltip));
});

describe('when scoping no libraries', () => {
    let context: a_renderer_scope;
    let parent: unstable_RendererContextValue;

    beforeEach(async () => {
        context = new a_renderer_scope();
        parent = aParentContext();
        await context.mount({ use: [], only: [unknownSlot] }, parent);
    });

    afterEach(async () => context.unmount());

    it('should render the content', () => context.html.should.equal('<span>scoped content</span>'));
    it('should leave the parent context in place', () => context.seen!.should.equal(parent));
});

describe('when scoping a library without a renderer above it', () => {
    let context: a_renderer_scope;

    beforeEach(async () => {
        context = new a_renderer_scope();
        await context.mount({ use: { ...scopedLibrary, Provider: context.RecordingProvider } });
    });

    afterEach(async () => context.unmount());

    it('should render the content as is', () => context.html.should.equal('<span>scoped content</span>'));
    it('should not provide a context', () => (context.seen === undefined).should.be.true);
    it('should not render the library provider', () => context.providerProps.length.should.equal(0));
});

describe('when scoping a library with a provider', () => {
    let context: a_renderer_scope;
    let parent: unstable_RendererContextValue;

    beforeEach(async () => {
        context = new a_renderer_scope();
        parent = aParentContext();
        await context.mount({ use: { ...scopedLibrary, Provider: context.RecordingProvider } }, parent);
    });

    afterEach(async () => context.unmount());

    it('should wrap the content in the library provider', () => context.html.should.equal('<section><span>scoped content</span></section>'));
    it('should hand the provider the parent setup', () => context.providerProps[0].setup.should.equal(parent.rendererSetup));
    it('should let the content see the scoped context inside the provider', () => context.seen!.layers.length.should.equal(2));
});
