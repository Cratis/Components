// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { findMentionRanges } from './findMentionRanges';

/**
 * A mention the user picked from the suggestions, remembered with where it sits in the draft so
 * the picked candidate — not whoever happens to share its name — is what gets sent.
 * @typeParam TCandidate Whatever describes who can be mentioned.
 */
export interface PickedMention<TCandidate extends { name: string }> {
    /** The index of the `@` that opens the mention. */
    start: number;

    /** The index just past the last character of the mentioned name. */
    end: number;

    /** Who was picked. */
    candidate: TCandidate;
}

/**
 * Moves picked mentions along with an edit of the draft. A mention before the edit stays, one
 * after it shifts by the change in length, and one the edit touches is dropped.
 * @param picks The picked mentions of the text before the edit.
 * @param before The text before the edit.
 * @param after The text after the edit.
 * @returns The picked mentions positioned in the new text.
 */
export const rebasePickedMentions = <TCandidate extends { name: string }>(
    picks: PickedMention<TCandidate>[],
    before: string,
    after: string,
): PickedMention<TCandidate>[] => {
    if (before === after || picks.length === 0) return picks;

    let prefix = 0;
    const shortest = Math.min(before.length, after.length);
    while (prefix < shortest && before[prefix] === after[prefix]) prefix++;

    let suffix = 0;
    while (
        suffix < shortest - prefix &&
        before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
    ) {
        suffix++;
    }

    const editedEnd = before.length - suffix;
    const delta = after.length - before.length;
    const rebased: PickedMention<TCandidate>[] = [];
    for (const pick of picks) {
        if (pick.end <= prefix) {
            rebased.push(pick);
        } else if (pick.start >= editedEnd) {
            rebased.push({ ...pick, start: pick.start + delta, end: pick.end + delta });
        }
    }
    return rebased;
};

/** Whether a picked mention still reads as the mention it was picked as. */
const stillReads = <TCandidate extends { name: string }>(
    text: string,
    pick: PickedMention<TCandidate>,
): boolean => {
    if (text.slice(pick.start, pick.end).toLowerCase() !== `@${pick.candidate.name.toLowerCase()}`) {
        return false;
    }
    const next = text[pick.end];
    return next === undefined || !/[a-z0-9]/i.test(next);
};

/**
 * Reduces a draft to who it mentions. Picked mentions count as the candidate that was picked;
 * names typed by hand count only when a single candidate carries the name, so an ambiguous typed
 * name is left unresolved rather than guessed.
 * @param text The draft text.
 * @param picks The picked mentions of the draft.
 * @param candidates Everyone who could be mentioned, with an identity comparable by `identify`.
 * @param identify Gives a candidate's identity.
 * @returns The mentioned candidates, each once, in order of first appearance.
 */
export const resolveMentions = <TCandidate extends { name: string }>(
    text: string,
    picks: PickedMention<TCandidate>[],
    candidates: TCandidate[],
    identify: (candidate: TCandidate) => string,
): TCandidate[] => {
    const found: { start: number; candidate: TCandidate }[] = [];
    const livePicks = picks.filter((pick) => stillReads(text, pick));
    livePicks.forEach((pick) => found.push({ start: pick.start, candidate: pick.candidate }));

    const idsByName = new Map<string, Set<string>>();
    candidates.forEach((candidate) => {
        const name = candidate.name.toLowerCase();
        const ids = idsByName.get(name) ?? new Set<string>();
        ids.add(identify(candidate));
        idsByName.set(name, ids);
    });
    const unambiguous = candidates.filter(
        (candidate) => idsByName.get(candidate.name.toLowerCase())!.size === 1,
    );
    for (const range of findMentionRanges(text, unambiguous)) {
        const covered = livePicks.some(
            (pick) => range.start < pick.end && range.end > pick.start,
        );
        if (!covered) {
            found.push({ start: range.start, candidate: range.candidate });
        }
    }

    const seen = new Set<string>();
    const mentioned: TCandidate[] = [];
    for (const { candidate } of found.sort((left, right) => left.start - right.start)) {
        const id = identify(candidate);
        if (!seen.has(id)) {
            seen.add(id);
            mentioned.push(candidate);
        }
    }
    return mentioned;
};
