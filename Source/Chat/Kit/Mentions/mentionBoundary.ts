// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// Internal helper shared by `findMentionRanges` and `pickedMentions`; intentionally not exported
// from the Mentions barrel, so it is not part of the public API.

/**
 * Whether the character closes a mention — anything that is not a letter or digit, in any script,
 * does.
 * @param character The character right after the mentioned name, if any.
 * @returns True when a mention can end before it.
 */
export const closesMention = (character: string | undefined): boolean =>
    character === undefined || !/[\p{L}\p{N}]/u.test(character);
