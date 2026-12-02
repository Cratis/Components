// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { utcDate } from './utcDate';

const offsetTimestamp = /^(\d{4}|[+-]\d{6})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

const instantTime = (instant: Date | string) => {
    if (typeof instant !== 'string') return Date.prototype.getTime.call(instant);
    const parts = offsetTimestamp.exec(instant);
    if (!parts || !utcDate(Number(parts[1]), Number(parts[2]), Number(parts[3]))) return Number.NaN;
    return Date.parse(instant);
};

/** Formats a Date or an ISO timestamp with an explicit offset in the viewer's time zone unless overridden. */
export const formatInstant = (
    instant: Date | string | null | undefined,
    locale: string,
    options?: Intl.DateTimeFormatOptions,
): string => {
    if (instant === null || instant === undefined) return '';
    try {
        const timestamp = instantTime(instant);
        return Number.isFinite(timestamp) ? new Intl.DateTimeFormat(locale, options).format(timestamp) : '';
    } catch {
        return '';
    }
};
