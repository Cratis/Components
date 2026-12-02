// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** Intl date formatting options for a calendar date, which cannot be shifted to another time zone. */
export type CalendarDateFormatOptions = Omit<Intl.DateTimeFormatOptions, 'timeZone'> & { timeZone?: never };
