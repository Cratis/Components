// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { unstable_AdapterError, unstable_adapterErrorCodes } from '../errors';
import { unstable_RendererContext, type unstable_RendererContextValue } from '../RendererContext';
import { unstable_RendererScope as RendererScope, type unstable_RendererScopeProps } from '../RendererScope';
import type { unstable_SlotId } from '../slots';
import { createTestLibrary } from '../for_resolution/testLibrary';
import { a_renderer_scope, aParentContext, scopedLibrary } from './given/a_renderer_scope';

const unknownSlotDiagnostic = (adapterId: string) => ({
    code: unstable_adapterErrorCodes.missingRequirement,
    adapterId,
    message: "RendererScope only includes unknown slot 'common.unknown'.",
    remedy: 'Use only slot identifiers declared by the installed Components version.',
});
// SAFETY: The fixtures deliberately step outside the slot union and the ABI version to exercise runtime validation.
const unknownSlot = 'common.unknown' as unknown as unstable_SlotId;
const mismatchedLibrary = createTestLibrary('mismatched', {}, { abi: 99 as unknown as 1 });
const reported = (parent: unstable_RendererContextValue) =>
    (parent.reportDiagnostic as unknown as { mock: { calls: unknown[][] } }).mock.calls.map(call => call[0]);

describe('when a scope includes an unknown slot under a degrading renderer', () => {
    let context: a_renderer_scope;
    let parent: unstable_RendererContextValue;

    beforeEach(async () => {
        context = new a_renderer_scope();
        parent = aParentContext('degrade');
        await context.mount({ use: scopedLibrary, only: ['common.button', unknownSlot] }, parent);
    });

    afterEach(async () => context.unmount());

    it('should report the unknown slot', () => reported(parent).should.deep.equal([unknownSlotDiagnostic('scoped')]));
    it('should render the content', () => context.html.should.equal('<span>scoped content</span>'));
    it('should limit the scoped layer to the known slots', () => [...context.seen!.layers[1].only!].should.deep.equal(['common.button']));
});

describe('when an invalid library is scoped with an unknown slot under a degrading renderer', () => {
    let context: a_renderer_scope;
    let parent: unstable_RendererContextValue;

    beforeEach(async () => {
        context = new a_renderer_scope();
        parent = aParentContext('degrade');
        await context.mount({ use: mismatchedLibrary, only: [unknownSlot] }, parent);
    });

    afterEach(async () => context.unmount());

    it('should report the library problems before the unknown slot', () =>
        reported(parent).map(diagnostic => (diagnostic as { code: string }).code).should.deep.equal([
            unstable_adapterErrorCodes.abiMismatch,
            unstable_adapterErrorCodes.missingRequirement,
        ]));
});

describe('when a scope re-renders with the same diagnostics under a degrading renderer', () => {
    let context: a_renderer_scope;
    let parent: unstable_RendererContextValue;

    beforeEach(async () => {
        context = new a_renderer_scope();
        parent = aParentContext('degrade');
        const props = { use: scopedLibrary, only: [unknownSlot] };
        await context.mount(props, parent);
        await context.rerender(props, parent);
    });

    afterEach(async () => context.unmount());

    it('should report them once', () => reported(parent).length.should.equal(1));
});

describe('when a scope has diagnostics', () => {
    const renderScope = (use: unstable_RendererScopeProps['use'], parent: unstable_RendererContextValue | undefined) => {
        const scope = (
            <RendererScope use={use} only={[unknownSlot]}>
                <span />
            </RendererScope>
        );
        try {
            renderToStaticMarkup(parent ? <unstable_RendererContext.Provider value={parent}>{scope}</unstable_RendererContext.Provider> : scope);
        } catch (error: unknown) {
            return error;
        }
        return undefined;
    };

    it.each([
        { renderer: 'a strict renderer', parent: () => aParentContext('strict') },
        { renderer: 'no renderer', parent: () => undefined },
    ])('should throw the first one under $renderer', ({ parent }) => {
        const caught = renderScope(scopedLibrary, parent());
        caught!.should.be.instanceOf(unstable_AdapterError);
        (caught as unstable_AdapterError).diagnostic.should.deep.equal(unknownSlotDiagnostic('scoped'));
    });

    it('should throw the library problem before the unknown slot', () =>
        (renderScope(mismatchedLibrary, aParentContext('strict')) as unstable_AdapterError).diagnostic.code.should.equal(unstable_adapterErrorCodes.abiMismatch));

    it('should not throw for an unknown slot when no library is scoped', () =>
        (renderScope([], aParentContext('strict')) === undefined).should.be.true);
});
