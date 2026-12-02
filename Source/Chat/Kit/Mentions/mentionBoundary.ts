// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// Internal helper shared by `findMentionRanges` and `pickedMentions`; intentionally not exported
// from the Mentions barrel, so it is not part of the public API.

/** Whether the character before the `@` lets it open a mention — a mention starts a word. */
const opensMention = (character: string | undefined): boolean =>
    character === undefined || /\s/u.test(character);

/**
 * Whether the character closes a mention — anything that is not a letter or digit, in any script,
 * does.
 * @param character The character right after the mentioned name, if any.
 * @returns True when a mention can end before it.
 */
const closesMention = (character: string | undefined): boolean =>
    character === undefined || !/[\p{L}\p{N}]/u.test(character);

/** The whole character starting at the index — both halves of a surrogate pair, never one. */
const characterAt = (text: string, index: number): string | undefined => {
    const codePoint = text.codePointAt(index);
    return codePoint === undefined ? undefined : String.fromCodePoint(codePoint);
};

/** The whole character ending just before the index — both halves of a surrogate pair, never one. */
const characterBefore = (text: string, index: number): string | undefined => {
    if (index <= 0) return undefined;
    const pair = index >= 2 ? characterAt(text, index - 2) : undefined;
    return pair?.length === 2 ? pair : text[index - 1];
};

/**
 * Whether what surrounds a span of text lets it stand as a mention: it has to start a word, and
 * the name must not continue into a letter or digit. Whole characters are read on both sides, so
 * a letter or digit outside the Basic Multilingual Plane counts like any other.
 * @param text The text holding the span.
 * @param start The index of the `@` that opens the span.
 * @param end The index just past the last character of the name.
 * @returns True when the span is bounded as a mention on both sides.
 */
export const isBoundedAsMention = (text: string, start: number, end: number): boolean =>
    opensMention(characterBefore(text, start)) && closesMention(characterAt(text, end));
