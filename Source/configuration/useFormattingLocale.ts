// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useLocale } from 'react-aria-components/I18nProvider';
import { useContext } from 'react';
import { ConfiguredDateLocaleContext, useCratisComponentsConfig } from './CratisComponentsContext';

export const canonicalLocale = (locale: string | undefined) => {
    if (!locale) return undefined;
    try {
        return new Intl.Locale(locale).toString();
    } catch {
        return undefined;
    }
};

export const useFormattingLocale = (formatLocale?: string, legacyLocale?: string) => {
    const { locale: uiLocale } = useLocale();
    const configuredLocale = canonicalLocale(useCratisComponentsConfig().formatLocale);
    const explicitLocale = canonicalLocale(formatLocale);
    return {
        uiLocale,
        formatLocale: explicitLocale ?? canonicalLocale(legacyLocale) ?? configuredLocale ?? uiLocale,
        separatesFormatting: explicitLocale !== undefined || configuredLocale !== undefined,
    };
};

/** Returns undefined when native date formatting should use the browser locale. */
export const useConfiguredDateLocale = () => useContext(ConfiguredDateLocaleContext);
