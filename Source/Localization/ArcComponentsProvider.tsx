// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useMemo } from 'react';
import { CratisComponentsProvider, type CratisComponentsProviderProps } from '../Common/CratisComponentsProvider';
import type { ComponentsCatalog } from './ComponentsCatalog';
import { useArcLocale } from './useArcLocale';
import { useLoadedComponentsCatalog, type ComponentsCatalogRegistry } from './useLoadedComponentsCatalog';

/** Components provider props, with legacy language registration when no catalog or registry is supplied. */
export type ArcComponentsProviderProps = Omit<CratisComponentsProviderProps, 'messagePacks'> & {
    /**
     * Caller-owned registry used to load Components messages for the current UI locale.
     * Keep the registry reference stable across renders. An explicit `value.catalog` takes precedence and stops automatic loads.
     */
    catalogRegistry?: ComponentsCatalogRegistry;
};

const resolveLocalizedValue = (
    value: ArcComponentsProviderProps['value'],
    locale: string | undefined,
    formatLocale: string | undefined,
    catalog: ComponentsCatalog | undefined,
) => ({
    ...value,
    ...(locale === undefined ? {} : { locale }),
    ...(formatLocale === undefined ? {} : { formatLocale }),
    ...(catalog === undefined ? {} : { catalog }),
});

/**
 * Follows the nearest Arc locale unless an explicit Components locale or formatting locale is supplied.
 * Automatic Bokmål registration without a catalog or registry is deprecated and will be removed in a future major release.
 */
export const ArcComponentsProvider = ({ value, catalogRegistry, ...props }: ArcComponentsProviderProps) => {
    const arcLocale = useArcLocale();
    const locale = value?.locale ?? arcLocale?.locale;
    const formatLocale = value?.formatLocale ?? arcLocale?.formatLocale;
    const registry = value?.catalog ? undefined : catalogRegistry;
    const catalog = useLoadedComponentsCatalog(registry, locale ?? 'en-US');
    const resolved = useMemo(
        () => resolveLocalizedValue(value, locale, formatLocale, catalog),
        [value, locale, formatLocale, catalog],
    );
    return <CratisComponentsProvider {...props} value={resolved} messagePacks={registry ? undefined : 'builtin'} />;
};
