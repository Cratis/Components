// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/** Named scalar arguments supplied to Components catalog templates. */
export type ComponentsMessageArguments = Readonly<Record<string, string | number | boolean>>;

/** A translator for the active UI language, such as an Arc catalog registry snapshot. */
export interface ComponentsCatalog {
    /** Returns a formatted message, or undefined to fall back to Components English. */
    t(id: string, values?: ComponentsMessageArguments): string | undefined;
}
