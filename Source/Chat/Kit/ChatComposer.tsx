// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useChatText } from '../useChatText';
import type React from 'react';
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { AnchoredOverlay } from './AnchoredOverlay';
import type { BuildAvatarUrlParams } from './Avatar';
import { activeMentionQuery } from './Mentions/activeMentionQuery';
import { applyMention } from './Mentions/applyMention';
import { mentionOptionId } from './Mentions/mentionOptionId';
import {
    applyEditToPickedMentions,
    rebasePickedMentions,
    resolveMentions,
    type PickedMention,
} from './Mentions/pickedMentions';
import { matchCandidates } from './Mentions/matchCandidates';
import { MentionSuggestions, type MentionCandidate } from './Mentions';
import { ReactionPicker, type ReactionPickerLabels } from './ReactionPicker';
import { describeComponent } from '../../configuration/identity/describeComponent';
import { useComponentPresentation } from '../../configuration/identity/useComponentPresentation';

/** Overrides for the composer's own labels. Any field left unset falls back to a literal English
 *  default. */
export interface ChatComposerLabels {
    /** Placeholder text for the draft input. Defaults to `'Write a message… (Enter to send)'`. */
    placeholder?: string;
    /** Tooltip/accessible label for the emoji-insert toggle. Defaults to `'Insert emoji'`. */
    insertEmoji?: string;
    /** Tooltip for the send button. Defaults to `'Send'`. */
    send?: string;
    /** Accessible label for the send button. Defaults to `'Send message'`. */
    sendMessage?: string;
    /** Labels forwarded to the emoji-insert {@link ReactionPicker}. */
    reactionPicker?: ReactionPickerLabels;
}

/**
 * Props for the compose row of a conversation — the text area, the `@` mention list it opens, and
 * the send button. It owns the draft so the surrounding panel stays a renderer of messages.
 */
export interface ChatComposerProps {
    /** Everyone who can be mentioned from this conversation. Omit to turn mentions off. */
    mentionCandidates?: MentionCandidate[];

    /**
     * Resolves who can be mentioned as the person types, invoked with what has been typed after
     * the `@` — for hosts whose candidates come from a lookup rather than a list they already
     * hold. May answer synchronously or with a promise; a stale answer (one that arrives after
     * the query has moved on) is dropped. Combines with {@link mentionCandidates} when both are
     * given.
     * @param query What has been typed after the `@`.
     * @returns The candidates matching the query.
     */
    resolveMentionCandidates?: (
        query: string,
    ) => MentionCandidate[] | Promise<MentionCandidate[]>;

    /**
     * Invoked with the trimmed message text when the user sends, together with who that text
     * actually mentions — reduced from every candidate the draft saw, so a mention that was
     * picked but edited away again does not count.
     */
    onSend: (text: string, mentions: MentionCandidate[]) => void;

    /** Whether to take focus when mounted. */
    autoFocus?: boolean;

    /** Disables drafting, emoji insertion, and sending. Defaults to false. */
    disabled?: boolean;

    /** Builds the avatar image URL for mention candidates. Omit to always show initials. */
    buildAvatarUrl?: (params: BuildAvatarUrlParams) => string;

    /** Overrides for the composer's labels. Unset fields fall back to literal English defaults. */
    labels?: ChatComposerLabels;
}

/**
 * Imperative actions a caller can drive on the composer without owning its draft state — used by a
 * quick reply, which sets the starting text for whatever the person types next rather than sending
 * anything itself.
 */
export interface ChatComposerHandle {
    /** Replaces the current draft and takes focus, caret placed at the end. */
    prefill: (text: string) => void;
}

const chatComposerDescriptor = describeComponent<ChatComposerProps>('ChatComposer', [
    { name: 'autoFocus', label: 'Focus on show', type: 'boolean', description: 'Focus the text area when the composer is enabled.', defaultValue: false },
    { name: 'disabled', label: 'Disabled', type: 'boolean', defaultValue: false },
]);

/**
 * The compose row of a conversation — the text area, the `@` mention list it opens, and the send
 * button. It owns the draft so the surrounding panel stays a renderer of messages.
 */
export const ChatComposer = forwardRef<ChatComposerHandle, ChatComposerProps>(
    (
        incoming,
        handleRef,
    ) => {
        const text = useChatText();
        const [presented, marker] = useComponentPresentation(chatComposerDescriptor, incoming);
        const {
            mentionCandidates,
            resolveMentionCandidates,
            onSend,
            autoFocus = false,
            disabled = false,
            buildAvatarUrl,
            labels,
        } = presented;
        const [draft, setDraft] = useState<{
            text: string;
            caret: number;
            picks: PickedMention<MentionCandidate>[];
        }>({ text: '', caret: 0, picks: [] });
        const [highlightedIndex, setHighlightedIndex] = useState(0);
        // The query the user dismissed with Escape; it stays closed until the query itself changes.
        const [dismissed, setDismissed] = useState<{ start: number; text: string } | null>(null);
        const listId = useId();
        const [showEmojiPicker, setShowEmojiPicker] = useState(false);
        const [resolvedCandidates, setResolvedCandidates] = useState<MentionCandidate[]>(
            [],
        );
        const inputRef = useRef<HTMLTextAreaElement>(null);
        const didAutoFocus = useRef(false);
        const emojiButtonRef = useRef<HTMLButtonElement>(null);
        // Every candidate this draft has seen — resolved or picked — so the mentions reported on
        // send can be found again even when the resolver's latest answer no longer includes them.
        const seenCandidatesRef = useRef(new Map<string, MentionCandidate>());

        const mentionsEnabled = !!mentionCandidates || !!resolveMentionCandidates;
        const query = mentionsEnabled
            ? activeMentionQuery(draft.text, draft.caret)
            : null;
        const queryText = query?.text;
        const isDismissed =
            dismissed !== null && query?.start === dismissed.start && query.text === dismissed.text;

        useEffect(() => {
            if (dismissed !== null && !isDismissed) {
                setDismissed(null);
            }
        }, [dismissed, isDismissed]);

        useEffect(() => {
            if (!resolveMentionCandidates || queryText === undefined) {
                setResolvedCandidates((previous) =>
                    previous.length === 0 ? previous : [],
                );
                return;
            }
            let cancelled = false;
            Promise.resolve(resolveMentionCandidates(queryText))
                .then((candidates) => {
                    if (cancelled) return;
                    setResolvedCandidates(candidates);
                    candidates.forEach((candidate) =>
                        seenCandidatesRef.current.set(candidate.id, candidate),
                    );
                })
                .catch(() => {
                    if (!cancelled) {
                        setResolvedCandidates([]);
                    }
                });
            return () => {
                cancelled = true;
            };
        }, [resolveMentionCandidates, queryText]);

        const uniqueById = (candidates: MentionCandidate[]): MentionCandidate[] => {
            const byId = new Map<string, MentionCandidate>();
            candidates.forEach((candidate) => {
                if (!byId.has(candidate.id)) {
                    byId.set(candidate.id, candidate);
                }
            });
            return [...byId.values()];
        };

        const candidatePool = uniqueById([
            ...(mentionCandidates ?? []),
            ...resolvedCandidates,
        ]);
        // A query that ends in whitespace and spells a candidate's full name is a mention already
        // made — the trailing space applyMention writes is its closing. Without this, Enter right
        // after picking would re-pick the same name instead of sending the message.
        const queryIsCompleteMention =
            query !== null &&
            /\s$/.test(query.text) &&
            candidatePool.some(
                (candidate) =>
                    candidate.name.toLowerCase() === query.text.trim().toLowerCase(),
            );
        const suggestions =
            query && !queryIsCompleteMention && !isDismissed
                ? matchCandidates(candidatePool, query.text)
                : [];
        const isSuggesting = !disabled && suggestions.length > 0;
        const highlighted = Math.min(highlightedIndex, suggestions.length - 1);

        useEffect(() => {
            if (autoFocus && !disabled && !didAutoFocus.current && inputRef.current) {
                inputRef.current.focus();
                didAutoFocus.current = true;
            }
        }, [autoFocus, disabled]);

        useEffect(() => {
            if (disabled) {
                setShowEmojiPicker(false);
            }
        }, [disabled]);

        useImperativeHandle(
            handleRef,
            () => ({
                prefill: (text: string) => {
                    setDraft({ text, caret: text.length, picks: [] });
                    requestAnimationFrame(() => {
                        inputRef.current?.focus();
                        inputRef.current?.setSelectionRange(text.length, text.length);
                    });
                },
            }),
            [],
        );

        // The selection a `beforeinput` announced — what the edit it announces replaces. It is
        // kept only until the next `input` event; anything else that reads the draft discards it.
        const announcedEdit = useRef<{
            announcement: Event;
            start: number;
            end: number;
        } | null>(null);
        // The selection an `input` event replaced, usable only while that very event is handled.
        const pairedEdit = useRef<{
            input: Event;
            replaced?: { start: number; end: number };
        } | null>(null);
        useEffect(() => {
            const input = inputRef.current;
            if (!input) return;
            const announce = (event: Event) => {
                announcedEdit.current = {
                    announcement: event,
                    start: input.selectionStart,
                    end: input.selectionEnd,
                };
            };
            const pair = (event: Event) => {
                const announced = announcedEdit.current;
                announcedEdit.current = null;
                // An announcement that was cancelled never led to this edit.
                const replaced =
                    announced && !announced.announcement.defaultPrevented
                        ? { start: announced.start, end: announced.end }
                        : undefined;
                pairedEdit.current = { input: event, replaced };
                // Writing the text that is already there — pasting a mention over itself — is not
                // a change to React, so no change handler runs; the picks are settled here instead.
                const text = input.value;
                const caret = input.selectionStart ?? text.length;
                setDraft((current) =>
                    current.text === text
                        ? {
                              ...current,
                              caret,
                              picks: rebasePickedMentions(current.picks, text, text, caret, replaced),
                          }
                        : current,
                );
            };
            input.addEventListener('beforeinput', announce);
            input.addEventListener('input', pair);
            return () => {
                input.removeEventListener('beforeinput', announce);
                input.removeEventListener('input', pair);
            };
        }, []);

        const readDraft = (element: HTMLTextAreaElement, edit?: Event) => {
            const paired = pairedEdit.current;
            const replaced = edit && paired?.input === edit ? paired.replaced : undefined;
            if (!edit) {
                // Moving the caret is not the edit an announcement was waiting for.
                announcedEdit.current = null;
            }
            const text = element.value;
            // Only editing the text restarts the selection. Resetting on every key event would undo the
            // arrow-key navigation on the very next keyup.
            if (text !== draft.text) {
                setHighlightedIndex(0);
            }
            const caret = element.selectionStart ?? text.length;
            const edited = edit !== undefined || text !== draft.text;
            setDraft({
                text,
                caret,
                picks: edited
                    ? rebasePickedMentions(draft.picks, draft.text, text, caret, replaced)
                    : draft.picks,
            });
        };

        const send = () => {
            const trimmed = draft.text.trim();
            if (!trimmed || disabled) return;
            const known = uniqueById([
                ...(mentionCandidates ?? []),
                ...seenCandidatesRef.current.values(),
            ]);
            onSend(
                trimmed,
                resolveMentions(draft.text, draft.picks, known, (candidate) => candidate.id),
            );
            seenCandidatesRef.current.clear();
            setDraft({ text: '', caret: 0, picks: [] });
        };

        const choose = (candidate: MentionCandidate) => {
            if (!query) return;
            seenCandidatesRef.current.set(candidate.id, candidate);
            const applied = applyMention(draft.text, draft.caret, query, candidate.name);
            // The picked name replaces what was typed after the @, so any mention in that span goes.
            const picks = applyEditToPickedMentions(
                draft.picks,
                query.start,
                draft.caret,
                applied.caret - query.start,
            );
            setDraft({
                ...applied,
                picks: [
                    ...picks,
                    {
                        start: query.start,
                        end: query.start + 1 + candidate.name.length,
                        candidate,
                    },
                ],
            });
            setHighlightedIndex(0);
            // The caret has to be restored after React has written the new value back into the element.
            requestAnimationFrame(() =>
                inputRef.current?.setSelectionRange(applied.caret, applied.caret),
            );
            inputRef.current?.focus();
        };

        const insertEmoji = (emoji: string) => {
            const text = `${draft.text.slice(0, draft.caret)}${emoji}${draft.text.slice(draft.caret)}`;
            const caret = draft.caret + emoji.length;
            setDraft({
                text,
                caret,
                picks: applyEditToPickedMentions(draft.picks, draft.caret, draft.caret, emoji.length),
            });
            setShowEmojiPicker(false);
            // Same restore-after-write pattern as choose() above — React has to write the new value in
            // before the caret can be placed past the emoji it inserted.
            requestAnimationFrame(() => {
                inputRef.current?.focus();
                inputRef.current?.setSelectionRange(caret, caret);
            });
        };

        const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
            if (isSuggesting) {
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    const step = event.key === 'ArrowDown' ? 1 : suggestions.length - 1;
                    setHighlightedIndex((highlighted + step) % suggestions.length);
                    return;
                }

                if (event.key === 'Enter' || event.key === 'Tab') {
                    event.preventDefault();
                    choose(suggestions[highlighted]);
                    return;
                }

                if (event.key === 'Escape') {
                    event.preventDefault();
                    // The Escape belongs to the list while it is open, not to a dialog around the composer.
                    event.stopPropagation();
                    // Closing the list leaves the draft and caret alone.
                    setDismissed(query);
                    return;
                }
            }

            if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                send();
            }
        };

        return (
            <div className='chat-composer' {...marker}>
                {isSuggesting && (
                    <MentionSuggestions
                        candidates={suggestions}
                        highlightedIndex={highlighted}
                        id={listId}
                        onSelect={choose}
                        onHighlight={setHighlightedIndex}
                        buildAvatarUrl={buildAvatarUrl}
                    />
                )}
                <textarea
                    ref={inputRef}
                    className='chat-composer__input'
                    value={draft.text}
                    onChange={(event) => readDraft(event.target, event.nativeEvent)}
                    onKeyUp={(event) => readDraft(event.currentTarget)}
                    onClick={(event) => readDraft(event.currentTarget)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                        text('components.chat.chatComposer.placeholder', labels?.placeholder)
                    }
                    rows={2}
                    aria-autocomplete={isSuggesting ? 'list' : undefined}
                    aria-controls={isSuggesting ? listId : undefined}
                    aria-activedescendant={isSuggesting ? mentionOptionId(listId, highlighted) : undefined}
                    disabled={disabled}
                />
                <button
                    ref={emojiButtonRef}
                    type='button'
                    className='chat-composer__emoji-toggle'
                    disabled={disabled}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setShowEmojiPicker((previous) => !previous)}
                    title={text('components.chat.chatComposer.insertEmoji', labels?.insertEmoji)}
                    aria-label={text('components.chat.chatComposer.insertEmoji', labels?.insertEmoji)}
                    aria-expanded={showEmojiPicker}
                >
                    ☺
                </button>
                <button
                    type='button'
                    className='chat-composer__send'
                    onClick={send}
                    disabled={disabled || !draft.text.trim()}
                    title={text('components.chat.chatComposer.send', labels?.send)}
                    aria-label={text('components.chat.chatComposer.sendMessage', labels?.sendMessage)}
                >
                    <svg
                        width='16'
                        height='16'
                        viewBox='0 0 24 24'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='2.5'
                        aria-hidden='true'
                    >
                        <line x1='22' y1='2' x2='11' y2='13' />
                        <polygon points='22 2 15 22 11 13 2 9 22 2' />
                    </svg>
                </button>
                {/* Portaled to <body>, same reason as the reaction picker on a message bubble: the chat
                panel scrolls/clips, so a picker positioned inside it would be cut off at the edge. */}
                <AnchoredOverlay
                    anchorRef={emojiButtonRef}
                    open={showEmojiPicker && !disabled}
                    side='above'
                    align='right'
                    gap={6}
                >
                    <ReactionPicker
                        anchorRef={emojiButtonRef}
                        onPick={insertEmoji}
                        onDismiss={() => setShowEmojiPicker(false)}
                        labels={labels?.reactionPicker}
                    />
                </AnchoredOverlay>
            </div>
        );
    },
);
ChatComposer.displayName = 'ChatComposer';
