// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useMemo } from 'react';
import { CratisComponentsProvider, type CratisComponentsProviderProps } from '../Common/CratisComponentsProvider';
import { useArcLocale } from './useArcLocale';

/** Components provider props, with built-in message packs always enabled by the bridge. */
export type ArcComponentsProviderProps = Omit<CratisComponentsProviderProps, 'messagePacks'>;

/** Follows the nearest Arc locale unless an explicit Components locale or formatting locale is supplied. */
export const ArcComponentsProvider = ({ value, ...props }: ArcComponentsProviderProps) => {
    const arcLocale = useArcLocale();
    const locale = value?.locale ?? arcLocale?.locale;
    const formatLocale = value?.formatLocale ?? arcLocale?.formatLocale;
    const resolved = useMemo(() => ({
        ...value,
        ...(locale === undefined ? {} : { locale }),
        ...(formatLocale === undefined ? {} : { formatLocale }),
    }), [value, locale, formatLocale]);
    return <CratisComponentsProvider {...props} value={resolved} messagePacks='builtin' />;
};
