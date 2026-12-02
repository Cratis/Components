// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { CalendarDateFormatOptions } from './CalendarDateFormatOptions';
import type { CalendarDateParts } from './CalendarDateParts';
import { utcDate } from './utcDate';

/** Formats ISO calendar parts without a time-zone shift. Returns an empty string for an absent or invalid date. */
export const formatCalendarDate = (
    parts: CalendarDateParts | null | undefined,
    locale: string,
    options?: CalendarDateFormatOptions,
): string => {
    if (!parts || parts.year < 1) return '';
    const date = utcDate(parts.year, parts.month, parts.day);
    if (!date) return '';
    try {
        return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date);
    } catch {
        return '';
    }
};
