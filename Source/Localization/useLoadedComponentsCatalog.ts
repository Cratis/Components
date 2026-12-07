// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useLayoutEffect, useState } from 'react';
import type { ComponentsCatalog } from './ComponentsCatalog';

/**
 * Loads Components message catalogs by language tag. The application creates and owns the registry;
 * pass the same instance on every render so loaded catalogs are reused.
 */
export interface ComponentsCatalogRegistry {
    /**
     * Loads the catalog for a BCP 47 language tag, such as `nb-NO`.
     * Called when the UI locale changes; a rejected promise keeps the previously loaded catalog in use.
     * @param tag - The UI language tag to load messages for.
     * @returns The catalog for the tag.
     */
    load(tag: string): Promise<ComponentsCatalog>;
}

const useCommittedEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

type CatalogRequest = { scope: { registry: ComponentsCatalogRegistry | undefined }; tag: string };
type CatalogResult = { request: CatalogRequest; catalog: ComponentsCatalog };

const useCatalogResult = (request: CatalogRequest) => {
    const [loaded, setLoaded] = useState<CatalogResult>();
    useCommittedEffect(() => {
        const { scope: { registry }, tag } = request;
        if (!registry) return;
        let current = true;
        const load = async () => {
            // Defer the loader past the commit and skip effect setups that are immediately cleaned up.
            await Promise.resolve();
            if (!current) return;
            try {
                const catalog = await registry.load(tag);
                if (current) setLoaded({ request, catalog });
            } catch {
                if (current) console.warn(`[ArcComponentsProvider] Could not load Components catalog for ${tag}.`);
            }
        };
        void load();
        // Stop superseded promises from enqueueing results or warning after cleanup.
        return () => { current = false; };
    }, [request]);
    return loaded?.request === request ? loaded : undefined;
};

export const useLoadedComponentsCatalog = (registry: ComponentsCatalogRegistry | undefined, tag: string) => {
    const [request, setRequest] = useState<CatalogRequest>(() => ({ scope: { registry }, tag }));
    if (request.scope.registry !== registry || request.tag !== tag) {
        // Identify each request independently of its result, even when returning to the same registry or tag.
        const scope = request.scope.registry === registry ? request.scope : { registry };
        setRequest({ scope, tag });
    }

    const accepted = useCatalogResult(request);
    const [published, setPublished] = useState<CatalogResult>();
    useCommittedEffect(() => {
        // Only a result that reaches a commit for its own request can become the fallback.
        if (accepted) setPublished(accepted);
    }, [accepted]);

    return accepted?.catalog ?? (published?.request.scope === request.scope ? published.catalog : undefined);
};
