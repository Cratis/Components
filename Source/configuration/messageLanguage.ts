// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** Reads a locale's language, treating the Norwegian alias `no` as Bokmål. */
export const messageLanguage = (tag: string | undefined): string | undefined => {
    if (!tag) return undefined;
    try {
        const { language } = new Intl.Locale(tag);
        return language === 'no' ? 'nb' : language;
    } catch {
        return undefined;
    }
};
