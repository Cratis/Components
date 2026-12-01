// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

/**
 * Interpolates linearly between two values.
 * @param from The value at the start.
 * @param to The value at the end.
 * @param progress How far along, from 0 to 1.
 * @returns The interpolated value.
 */
export const lerp = (from: number, to: number, progress: number) => from + (to - from) * progress;

/**
 * Keeps a value between zero and a maximum.
 * @param value The value to keep in range.
 * @param max The largest allowed value.
 * @returns The clamped value.
 */
export const clamp = (value: number, max: number) => Math.min(Math.max(0, value), max);
