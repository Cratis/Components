// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** Returns localized Gregorian month names in January-to-December order. Defaults to long names. */
export const getMonthNames = (locale: string, width: 'long' | 'short' | 'narrow' = 'long'): string[] => {
    try {
        const formatter = new Intl.DateTimeFormat(locale, { month: width, calendar: 'gregory', timeZone: 'UTC' });
        return Array.from({ length: 12 }, (_, index) => formatter.format(Date.UTC(2000, index, 1)));
    } catch {
        return [];
    }
};
