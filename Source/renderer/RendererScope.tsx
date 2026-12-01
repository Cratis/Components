// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useContext, useEffect, useMemo, type ReactNode } from 'react';
import {
    unstable_AdapterError,
    unstable_adapterErrorCodes,
    type unstable_AdapterDiagnostic,
} from './errors';
import type { unstable_UiLibrary } from './manifest';
import {
    unstable_createRendererLayer,
    unstable_createResolvedSlotTable,
    unstable_isKnownSlot,
    unstable_resolveLibraryInput,
    unstable_validateUiLibrary,
    type unstable_RendererLayer,
    type unstable_ResolvedLibraryInput,
} from './resolve';
import {
    unstable_RendererContext,
    type unstable_RendererContextValue,
} from './RendererContext';
import type { unstable_SlotId } from './slots';

/** Props for a local renderer override. */
export interface unstable_RendererScopeProps {
    /** One renderer or an ordered last-wins composition used in this subtree. */
    readonly use: unstable_UiLibrary | readonly unstable_UiLibrary[];
    /** Optional slot allow-list. Other slots continue through outer scopes and the provider. */
    readonly only?: readonly unstable_SlotId[];
    /** Scoped application content. */
    readonly children: ReactNode;
}

const invalidOnlyDiagnostic = (
    library: unstable_UiLibrary,
    slotId: unknown,
): unstable_AdapterDiagnostic => ({
    code: unstable_adapterErrorCodes.missingRequirement,
    adapterId: library.id,
    message: `RendererScope only includes unknown slot '${String(slotId)}'.`,
    remedy: 'Use only slot identifiers declared by the installed Components version.',
});

const unknownOnlyDiagnostics = (
    library: unstable_UiLibrary,
    only: readonly unstable_SlotId[] | undefined,
): unstable_AdapterDiagnostic[] =>
    (only ?? [])
        .filter((slotId) => !unstable_isKnownSlot(slotId))
        .map((slotId) => invalidOnlyDiagnostic(library, slotId));

const scopeDiagnostics = (
    selected: unstable_ResolvedLibraryInput,
    only: readonly unstable_SlotId[] | undefined,
): readonly unstable_AdapterDiagnostic[] => {
    if (!selected.library)
        return Object.freeze([]) as readonly unstable_AdapterDiagnostic[];
    return Object.freeze([
        ...selected.references.flatMap((reference) =>
            unstable_validateUiLibrary(reference),
        ),
        ...unknownOnlyDiagnostics(selected.library, only),
    ]);
};

const scopeLayer = (
    selected: unstable_ResolvedLibraryInput,
    acceptedOnly: readonly unstable_SlotId[] | undefined,
): unstable_RendererLayer | undefined =>
    selected.library
        ? unstable_createRendererLayer(selected.library, acceptedOnly)
        : undefined;

const stackLayers = (
    parent: unstable_RendererContextValue | undefined,
    layer: unstable_RendererLayer | undefined,
): readonly unstable_RendererLayer[] | undefined =>
    parent && layer ? Object.freeze([...parent.layers, layer]) : undefined;

const scopedContext = (
    parent: unstable_RendererContextValue | undefined,
    layers: readonly unstable_RendererLayer[] | undefined,
    slots: unstable_RendererContextValue['slots'] | undefined,
): unstable_RendererContextValue | undefined =>
    parent && layers && slots
        ? Object.freeze({
              ...parent,
              layers,
              slots,
          })
        : undefined;

const reportWhenDegrading = (
    parent: unstable_RendererContextValue | undefined,
    diagnostics: readonly unstable_AdapterDiagnostic[],
) => {
    if (parent?.libraryMode === 'degrade') {
        diagnostics.forEach(parent.reportDiagnostic);
    }
};

const throwWhenStrict = (
    parent: unstable_RendererContextValue | undefined,
    diagnostics: readonly unstable_AdapterDiagnostic[],
) => {
    if ((parent?.libraryMode ?? 'strict') === 'strict' && diagnostics.length > 0) {
        throw new unstable_AdapterError(diagnostics[0]);
    }
};

/**
 * Applies a renderer locally. The nearest matching scope wins; `only` lets all other slots continue
 * through outer scopes and the application provider.
 *
 * @unstable Consumer contract. Expect changes until renderer conformance gates promote it.
 */
export const unstable_RendererScope = ({
    use,
    only,
    children,
}: unstable_RendererScopeProps) => {
    const parent = useContext(unstable_RendererContext);
    const selected = useMemo(() => unstable_resolveLibraryInput(use), [use]);
    const acceptedOnly = useMemo(() => only?.filter(unstable_isKnownSlot), [only]);
    const layer = useMemo(
        () => scopeLayer(selected, acceptedOnly),
        [acceptedOnly, selected],
    );
    const diagnostics = useMemo(() => scopeDiagnostics(selected, only), [only, selected]);

    useEffect(() => {
        reportWhenDegrading(parent, diagnostics);
    }, [diagnostics, parent]);

    const layers = useMemo(() => stackLayers(parent, layer), [layer, parent]);
    const slots = useMemo(
        () => (layers ? unstable_createResolvedSlotTable(layers) : undefined),
        [layers],
    );
    const value = useMemo<unstable_RendererContextValue | undefined>(
        () => scopedContext(parent, layers, slots),
        [layers, parent, slots],
    );

    throwWhenStrict(parent, diagnostics);

    const LibraryProvider = selected.library?.Provider;

    if (!value) return children;

    return (
        <unstable_RendererContext.Provider value={value}>
            {LibraryProvider ? (
                <LibraryProvider setup={value.rendererSetup}>{children}</LibraryProvider>
            ) : (
                children
            )}
        </unstable_RendererContext.Provider>
    );
};
