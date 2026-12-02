// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/**
 * Writes a developer-supplied name as an own property, so names such as `__proto__` never reach the
 * prototype setter. The object keeps its normal prototype.
 */
export const setOwn = <T>(target: Record<string, T>, key: string, value: T): void => {
    Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
};

/** Reads a developer-supplied name, ignoring members inherited from the prototype chain. */
export const getOwn = <T>(source: Record<string, T> | undefined, key: string): T | undefined =>
    source !== undefined && Object.hasOwn(source, key) ? source[key] : undefined;
