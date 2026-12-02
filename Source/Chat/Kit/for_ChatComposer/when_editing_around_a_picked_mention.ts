// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createElement } from 'react';
import { ChatAuthorKind } from '../ChatAuthorKind';
import { ChatComposer } from '../ChatComposer';
import type { MentionCandidate } from '../Mentions';
import {
    attemptCancelledEdit,
    click,
    edit,
    press,
    render,
    typeInto,
    unmount,
    type ComposerInTheDom,
    type Edit,
} from './given/a_composer_in_the_dom';

const alex = (id: string): MentionCandidate => ({
    id,
    name: 'Alex',
    hasAvatar: false,
    kind: ChatAuthorKind.User,
});

interface Sent {
    text: string;
    mentions: string[];
}

/** A composer whose draft is `@Alex ` with the second of two candidates named Alex picked. */
const aDraftWithTheSecondAlexPicked = async (sent: Sent[]) => {
    const composer = await render(
        createElement(ChatComposer, {
            mentionCandidates: [alex('alex-1'), alex('alex-2')],
            onSend: (text: string, mentions: MentionCandidate[]) => {
                sent.push({ text, mentions: mentions.map((candidate) => candidate.id) });
            },
        }),
    );
    const textarea = document.querySelector<HTMLTextAreaElement>('.chat-composer__input')!;
    await typeInto(textarea, '@Al');
    await click(document.querySelectorAll<HTMLButtonElement>('.mention-suggestions__item')[1]);
    return { composer, textarea };
};

const send = () => click(document.querySelector<HTMLButtonElement>('.chat-composer__send')!);

describe.each<[string, Edit, string]>([
    ['the same text', { select: [0, 5], value: '@Alex ', caret: 5 }, '@Alex'],
    ['longer text', { select: [0, 6], value: '@Alex hi ', caret: 9 }, '@Alex hi'],
    [
        'the same text without the selection being announced',
        { select: [0, 5], value: '@Alex ', caret: 5, announced: false },
        '@Alex',
    ],
    [
        'longer text without the selection being announced',
        { select: [0, 6], value: '@Alex hi ', caret: 9, announced: false },
        '@Alex hi',
    ],
])('when a whole picked same-name mention is replaced by pasting %s', (_kind, paste, expectedText) => {
    let composer: ComposerInTheDom;
    let sent: Sent[];

    beforeEach(async () => {
        sent = [];
        const draft = await aDraftWithTheSecondAlexPicked(sent);
        composer = draft.composer;
        await edit(draft.textarea, paste);
        await send();
    });

    afterEach(async () => {
        await unmount(composer);
    });

    it('should send the message', () => sent.map((message) => message.text).should.deep.equal([expectedText]));
    it('should not send the candidate that was picked before the paste', () =>
        sent[0].mentions.should.deep.equal([]));
});

describe.each<[string, Edit[], string]>([
    ['text is typed after it', [{ select: [6, 6], value: '@Alex h', caret: 7 }], '@Alex h'],
    [
        'text typed after it is deleted again',
        [
            { select: [6, 6], value: '@Alex h', caret: 7 },
            { select: [7, 7], value: '@Alex ', caret: 6 },
        ],
        '@Alex',
    ],
    ['text is typed before it', [{ select: [0, 0], value: 'hi @Alex ', caret: 3 }], 'hi @Alex'],
])('when a picked same-name mention is left alone while %s', (_kind, edits, expectedText) => {
    let composer: ComposerInTheDom;
    let sent: Sent[];

    beforeEach(async () => {
        sent = [];
        const draft = await aDraftWithTheSecondAlexPicked(sent);
        composer = draft.composer;
        for (const change of edits) {
            await edit(draft.textarea, change);
        }
        await send();
    });

    afterEach(async () => {
        await unmount(composer);
    });

    it('should send the message', () => sent.map((message) => message.text).should.deep.equal([expectedText]));
    it('should send the candidate that was picked', () =>
        sent[0].mentions.should.deep.equal(['alex-2']));
});

describe('when an edit over a picked same-name mention is cancelled and the caret is then moved', () => {
    let composer: ComposerInTheDom;
    let sent: Sent[];

    beforeEach(async () => {
        sent = [];
        const draft = await aDraftWithTheSecondAlexPicked(sent);
        composer = draft.composer;
        await attemptCancelledEdit(draft.textarea, [0, 5]);
        // Collapsing the selection to its end is what an arrow key does.
        draft.textarea.setSelectionRange(5, 5);
        await press(draft.textarea, 'ArrowRight');
        await send();
    });

    afterEach(async () => {
        await unmount(composer);
    });

    it('should send the message', () => sent.map((message) => message.text).should.deep.equal(['@Alex']));
    it('should send the candidate that was picked', () =>
        sent[0].mentions.should.deep.equal(['alex-2']));
});

describe('when an edit over a picked same-name mention is cancelled and the caret is then placed by clicking', () => {
    let composer: ComposerInTheDom;
    let sent: Sent[];

    beforeEach(async () => {
        sent = [];
        const draft = await aDraftWithTheSecondAlexPicked(sent);
        composer = draft.composer;
        await attemptCancelledEdit(draft.textarea, [0, 5]);
        draft.textarea.setSelectionRange(5, 5);
        await click(draft.textarea);
        await send();
    });

    afterEach(async () => {
        await unmount(composer);
    });

    it('should send the message', () => sent.map((message) => message.text).should.deep.equal(['@Alex']));
    it('should send the candidate that was picked', () =>
        sent[0].mentions.should.deep.equal(['alex-2']));
});
