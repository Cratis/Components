// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { findMentionRanges } from './findMentionRanges';
import { isBoundedAsMention } from './mentionBoundary';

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

/** An edit of the draft: `[start, oldEnd)` of the old text replaced by `newLength` characters. */
interface Edit {
    start: number;
    oldEnd: number;
    newLength: number;
}

/** What an edit did to the draft, as seen from outside: the two texts and where the caret ended up. */
interface Change {
    before: string;
    after: string;
    caret: number;
}

/**
 * Where the edited part of the old text ended, given that the caret sits at the end of what was
 * written — typing, deleting and pasting all leave it there, so everything after it is untouched.
 * @returns The index in the old text, or undefined when the texts do not agree after the caret.
 */
const editedUpTo = ({ before, after, caret }: Change): number | undefined => {
    if (caret < 0 || caret > after.length) return undefined;
    const oldEnd = before.length - (after.length - caret);
    return oldEnd >= 0 && before.slice(oldEnd) === after.slice(caret) ? oldEnd : undefined;
};

/** A selection is replaced as a whole, whatever is written over it. */
const editOverSelection = (
    { before, after, caret }: Change,
    { start, end }: { start: number; end: number },
    oldEnd: number,
): Edit | undefined => {
    const accountsForChange =
        oldEnd === end && caret >= start && before.slice(0, start) === after.slice(0, start);
    return accountsForChange ? { start, oldEnd, newLength: caret - start } : undefined;
};

/**
 * A bare caret is where text is inserted, or where a deletion or a composition next to it ends,
 * so the edit starts where the texts first differ. Deleting forward leaves the caret in place and
 * ends further on instead.
 */
const editAtCaret = (
    { before, after, caret }: Change,
    position: number,
    oldEnd: number,
): Edit | undefined => {
    const start = commonPrefix(before, after, Math.min(position, caret));
    const deletesForward = caret === position && start === position && oldEnd > position;
    return oldEnd === position || deletesForward
        ? { start, oldEnd, newLength: caret - start }
        : undefined;
};

const isWithin = (selection: { start: number; end: number }, length: number): boolean =>
    selection.start >= 0 && selection.start <= selection.end && selection.end <= length;

/**
 * The exact edit, worked out from the selection that was in place just before it.
 * @returns The edit, or undefined when the selection does not account for the change.
 */
const editOfSelection = (
    change: Change,
    replaced: { start: number; end: number },
): Edit | undefined => {
    const oldEnd = editedUpTo(change);
    if (oldEnd === undefined || !isWithin(replaced, change.before.length)) return undefined;
    return replaced.start === replaced.end
        ? editAtCaret(change, replaced.start, oldEnd)
        : editOverSelection(change, replaced, oldEnd);
};

/**
 * The widest edit two texts allow when the selection it replaced is not known. Only where the
 * edit ends can be told: at the caret when it is known, otherwise where the texts stop differing.
 * Where it starts cannot — replacing a mention with text that spells it again reads exactly like
 * typing after it — so the edit is taken to reach back to the start of the text.
 */
const widestEdit = (before: string, after: string, caret?: number): Edit => {
    const oldEnd = caret === undefined ? undefined : editedUpTo({ before, after, caret });
    if (oldEnd !== undefined) {
        return { start: 0, oldEnd, newLength: after.length - (before.length - oldEnd) };
    }
    const shortest = Math.min(before.length, after.length);
    const prefix = commonPrefix(before, after, shortest);
    const suffix = commonSuffix(before, after, shortest - prefix);
    return { start: 0, oldEnd: before.length - suffix, newLength: after.length - suffix };
};

/**
 * Moves picked mentions along with an edit of the draft. Call it for edits only: an edit that
 * writes the very text it replaces leaves the two texts identical and still drops what it touched.
 *
 * When the selection in place just before the edit is known and accounts for the change, the edit
 * is exact: mentions before it stay, mentions after it shift, mentions it touches are dropped.
 * Otherwise only mentions wholly after the edit are kept. A mention in front of it is dropped
 * rather than kept, because the edit may have replaced it with text that reads the same, and a
 * dropped mention falls back to being resolved by name instead of naming the wrong candidate.
 * @param picks The picked mentions of the text before the edit.
 * @param before The text before the edit.
 * @param after The text after the edit.
 * @param caret The caret position after the edit, when known.
 * @param replaced The selection in place just before the edit, when known.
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

    const exact =
        replaced !== undefined && caret !== undefined
            ? editOfSelection({ before, after, caret }, replaced)
            : undefined;
    const edit = exact ?? widestEdit(before, after, caret);
    return applyEditToPickedMentions(picks, edit.start, edit.oldEnd, edit.newLength);
};

/** Whether a picked mention still reads as the mention it was picked as, bounded on both sides. */
const stillReads = <TCandidate extends { name: string }>(
    text: string,
    pick: PickedMention<TCandidate>,
): boolean =>
    text.slice(pick.start, pick.end).toLowerCase() === `@${pick.candidate.name.toLowerCase()}` &&
    isBoundedAsMention(text, pick.start, pick.end);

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
