// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, use, type ReactNode } from 'react';
import { vi } from 'vitest';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../../../Common/for_Primitives/given/a_primitive_dom';
import type { unstable_AdapterDiagnostic } from '../../errors';
import type { CratisPresentationUiLibraryProviderProps } from '../../manifest';
import { unstable_RendererContext, type unstable_RendererContextValue } from '../../RendererContext';
import { unstable_RendererScope as RendererScope, type unstable_RendererScopeProps } from '../../RendererScope';
import { unstable_createRendererLayer } from '../../resolve';
import { buttonSlot, createTestLibrary, FirstButton, FirstTooltip, LastButton, tooltipSlot } from '../../for_resolution/testLibrary';

export const parentLibrary = createTestLibrary('parent', { ...buttonSlot(FirstButton), ...tooltipSlot(FirstTooltip) });
export const scopedLibrary = createTestLibrary('scoped', buttonSlot(LastButton));

/** The renderer context a scope sits under, with a recorded diagnostic reporter. */
export const aParentContext = (libraryMode: 'strict' | 'degrade' = 'strict'): unstable_RendererContextValue => {
    const layer = unstable_createRendererLayer(parentLibrary);
    return Object.freeze({
        layers: Object.freeze([layer]),
        slots: layer.slots,
        libraryMode,
        rendererFallback: 'core',
        overlayEnvironment: {} as unstable_RendererContextValue['overlayEnvironment'],
        rendererSetup: { application: 'example' } as unstable_RendererContextValue['rendererSetup'],
        coreSlots: {},
        providerLibraryReferences: Object.freeze([parentLibrary]),
        reportDiagnostic: vi.fn<(diagnostic: unstable_AdapterDiagnostic) => void>(),
    });
};

const ContextProbe = ({ onSeen }: { onSeen: (seen: unstable_RendererContextValue | undefined) => void }) => {
    onSeen(use(unstable_RendererContext));
    return <span>scoped content</span>;
};

/** Records the renderer context the scope's children see and the provider props the library receives. */
export class a_renderer_scope {
    seen: unstable_RendererContextValue | undefined;
    readonly providerProps: CratisPresentationUiLibraryProviderProps[] = [];
    mounted: MountedPrimitive | undefined;

    readonly Probe = () => <ContextProbe onSeen={this.record} />;

    readonly RecordingProvider = (props: CratisPresentationUiLibraryProviderProps) => {
        this.providerProps.push(props);
        return <section>{props.children}</section>;
    };

    async mount(props: Omit<unstable_RendererScopeProps, 'children'>, parent?: unstable_RendererContextValue) {
        const scope = (
            <RendererScope {...props}>
                <this.Probe />
            </RendererScope>
        );
        this.mounted = await mountPrimitive(this.wrap(scope, parent));
    }

    async rerender(props: Omit<unstable_RendererScopeProps, 'children'>, parent?: unstable_RendererContextValue) {
        const scope = (
            <RendererScope {...props}>
                <this.Probe />
            </RendererScope>
        );
        await act(async () => this.mounted!.root.render(this.wrap(scope, parent)));
    }

    get html() {
        return this.mounted!.container.innerHTML;
    }

    async unmount() {
        if (this.mounted) await unmountPrimitive(this.mounted);
        this.mounted = undefined;
    }

    private readonly record = (seen: unstable_RendererContextValue | undefined) => {
        this.seen = seen;
    };

    private wrap(scope: ReactNode, parent: unstable_RendererContextValue | undefined) {
        return parent ? <unstable_RendererContext.Provider value={parent}>{scope}</unstable_RendererContext.Provider> : scope;
    }
}
