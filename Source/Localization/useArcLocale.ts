// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { ArcContext } from '@cratis/arc.react';
import { useContext } from 'react';

interface ArcLocaleConfiguration {
    readonly locale: string;
    readonly supported: readonly string[];
    readonly formatLocale: string;
    readonly setLocale: (tag: string) => void;
}

/** Reads the optional locale structurally so older Arc peers require no adapter. */
export const useArcLocale = (): ArcLocaleConfiguration | undefined => {
    const context = useContext(ArcContext);
    const configuration: typeof context & { readonly locale?: ArcLocaleConfiguration } = context;
    return configuration.locale;
};
