// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** Constructs a UTC date without normalizing invalid parts or remapping years 0–99. */
export const utcDate = (year: number, month: number, day: number): Date | undefined => {
    if (![year, month, day].every(Number.isInteger)) return undefined;
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) return date;
    return undefined;
};
