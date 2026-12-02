// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** A date in the proleptic Gregorian calendar (ISO date parts), without a time or time zone. */
export interface CalendarDateParts {
    /** The full year, starting at 1. */
    year: number;
    /** The month, from 1 to 12. */
    month: number;
    /** The one-based day of the month. */
    day: number;
}
