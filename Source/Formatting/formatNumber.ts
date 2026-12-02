// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** Formats a finite number. Returns an empty string for an absent or non-finite value. */
export const formatNumber = (value: number | null | undefined, locale: string, options?: Intl.NumberFormatOptions): string => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '';
    try {
        return new Intl.NumberFormat(locale, options).format(value);
    } catch {
        return '';
    }
};
