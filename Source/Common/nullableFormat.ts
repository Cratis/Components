// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

export interface ParsedFormat {
    /** The format without the nullable marker; undefined when the property declares none (a bare `?`, or no format). */
    baseFormat: string | undefined;
    /** True when the format ends in `?`: null or omission is accepted. */
    nullable: boolean;
}

/** Splits a schema `format` into its base format and whether it is marked nullable with a trailing `?`. */
export const parseFormat = (format: string | undefined | null): ParsedFormat => {
    if (!format) return { baseFormat: undefined, nullable: false };
    if (!format.endsWith('?')) return { baseFormat: format, nullable: false };
    const baseFormat = format.slice(0, -1);
    return { baseFormat: baseFormat || undefined, nullable: true };
};

/** Re-applies the nullable marker to a format chosen for a property that was nullable. */
export const withNullableMarker = (format: string | undefined, nullable: boolean): string | undefined =>
    nullable ? `${format ?? ''}?` : format;
