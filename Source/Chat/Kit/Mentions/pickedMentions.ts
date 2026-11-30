// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { findMentionRanges } from './findMentionRanges';
import { closesMention } from './mentionBoundary';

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
 * Moves picked mentions along with an edit that replaced `[start, oldEnd)` of the old text with
 * `newLength` characters. A mention before the edit stays, one after it shifts by the change in
 * length, and one the edit touches is dropped.
 * @param picks The picked mentions of the text before the edit.
 * @param start Where the edit begins.
 * @param oldEnd Where the replaced text ended in the old text.
 * @param newLength How many characters took its place.
 * @returns The picked mentions positioned in the new text.
 */
export const applyEditToPickedMentions = <TCandidate extends { name: string }>(
    picks: PickedMention<TCandidate>[],
    start: number,
    oldEnd: number,
    newLength: number,
): PickedMention<TCandidate>[] => {
    const delta = newLength - (oldEnd - start);
    const rebased: PickedMention<TCandidate>[] = [];
    for (const pick of picks) {
        if (pick.end <= start) {
            rebased.push(pick);
        } else if (pick.start >= oldEnd) {
            rebased.push({ ...pick, start: pick.start + delta, end: pick.end + delta });
        }
    }
    return rebased;
};

const commonPrefix = (before: string, after: string, limit: number): number => {
    let length = 0;
    while (length < limit && before[length] === after[length]) length++;
    return length;
};

const commonSuffix = (before: string, after: string, limit: number): number => {
    let length = 0;
    while (
        length < limit &&
        before[before.length - 1 - length] === after[after.length - 1 - length]
    ) {
        length++;
    }
    return length;
};

/**
 * Moves picked mentions along with an edit of the draft, working out what was edited by comparing
 * the two texts. When the caret after the edit is known it anchors the edit — typing, deleting and
 * pasting all leave the caret at the end of what was written — which tells apart edits that the
 * texts alone cannot (deleting one of two identical mentions). Without it, a mention only survives
 * when the edit lands the same whichever end the comparison starts from.
 * @param picks The picked mentions of the text before the edit.
 * @param before The text before the edit.
 * @param after The text after the edit.
 * @param caret The caret position after the edit, when known.
 * @param replaced The selection the edit replaced, when known from before the edit. It is the
 * actual edited range, so replacing a mention with identical text still drops it.
 * @returns The picked mentions positioned in the new text.
 */
export const rebasePickedMentions = <TCandidate extends { name: string }>(
    picks: PickedMention<TCandidate>[],
    before: string,
    after: string,
    caret?: number,
    replaced?: { start: number; end: number },
): PickedMention<TCandidate>[] => {
    if (picks.length === 0) return picks;

    if (
        replaced !== undefined &&
        caret !== undefined &&
        replaced.start <= replaced.end &&
        replaced.end <= before.length &&
        caret >= replaced.start &&
        caret <= after.length &&
        after.slice(0, replaced.start) === before.slice(0, replaced.start) &&
        after.slice(caret) === before.slice(replaced.end)
    ) {
        return applyEditToPickedMentions(picks, replaced.start, replaced.end, caret - replaced.start);
    }

    if (before === after) return picks;

    if (caret !== undefined && caret >= 0 && caret <= after.length) {
        const oldEnd = before.length - (after.length - caret);
        if (oldEnd >= 0 && before.slice(oldEnd) === after.slice(caret)) {
            const start = commonPrefix(before, after, Math.min(oldEnd, caret));
            return applyEditToPickedMentions(picks, start, oldEnd, caret - start);
        }
    }

    const shortest = Math.min(before.length, after.length);
    const prefixFirst = commonPrefix(before, after, shortest);
    const suffixOfRest = commonSuffix(before, after, shortest - prefixFirst);
    const fromStart = applyEditToPickedMentions(
        picks,
        prefixFirst,
        before.length - suffixOfRest,
        after.length - suffixOfRest - prefixFirst,
    );

    const suffixFirst = commonSuffix(before, after, shortest);
    const prefixOfRest = commonPrefix(before, after, shortest - suffixFirst);
    const fromEnd = applyEditToPickedMentions(
        picks,
        prefixOfRest,
        before.length - suffixFirst,
        after.length - suffixFirst - prefixOfRest,
    );

    return fromStart.filter((pick) =>
        fromEnd.some(
            (other) =>
                other.candidate === pick.candidate &&
                other.start === pick.start &&
                other.end === pick.end,
        ),
    );
};

/** Whether a picked mention still reads as the mention it was picked as, bounded on both sides. */
const stillReads = <TCandidate extends { name: string }>(
    text: string,
    pick: PickedMention<TCandidate>,
): boolean => {
    if (text.slice(pick.start, pick.end).toLowerCase() !== `@${pick.candidate.name.toLowerCase()}`) {
        return false;
    }
    const previous = pick.start === 0 ? undefined : text[pick.start - 1];
    const next = text[pick.end];
    return (
        (previous === undefined || /\s/.test(previous)) &&
        closesMention(next)
    );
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
    // The longest matching name wins at a spot; if several candidates carry it the spot stays
    // unresolved rather than falling back to a shorter name or guessing one of them.
    for (const range of findMentionRanges(text, candidates)) {
        const covered = livePicks.some(
            (pick) => range.start < pick.end && range.end > pick.start,
        );
        const ambiguous = idsByName.get(range.candidate.name.toLowerCase())!.size > 1;
        if (!covered && !ambiguous) {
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
