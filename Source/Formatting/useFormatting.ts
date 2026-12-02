// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useMemo } from 'react';
import { useFormattingLocale } from '../configuration/useFormattingLocale';
import type { CalendarDateFormatOptions } from './CalendarDateFormatOptions';
import type { CalendarDateParts } from './CalendarDateParts';
import { formatCalendarDate } from './formatCalendarDate';
import { formatInstant } from './formatInstant';
import { formatNumber } from './formatNumber';
import { getMonthNames } from './getMonthNames';

/** Returns the active formatting locale and helpers bound to it. Updates when the provider locale changes. */
export const useFormatting = () => {
    const { formatLocale: locale } = useFormattingLocale();
    return useMemo(() => ({
        locale,
        formatCalendarDate: (parts: CalendarDateParts | null | undefined, options?: CalendarDateFormatOptions) =>
            formatCalendarDate(parts, locale, options),
        formatInstant: (instant: Date | string | null | undefined, options?: Intl.DateTimeFormatOptions) =>
            formatInstant(instant, locale, options),
        formatNumber: (value: number | null | undefined, options?: Intl.NumberFormatOptions) => formatNumber(value, locale, options),
        getMonthNames: (width?: Parameters<typeof getMonthNames>[1]) => getMonthNames(locale, width),
    }), [locale]);
};
