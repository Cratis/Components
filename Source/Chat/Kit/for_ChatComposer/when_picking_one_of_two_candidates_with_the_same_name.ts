// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act, createElement } from 'react';
import { ChatAuthorKind } from '../ChatAuthorKind';
import { ChatComposer } from '../ChatComposer';
import type { MentionCandidate } from '../Mentions';
import {
    click,
    render,
    typeInto,
    unmount,
    type ComposerInTheDom,
} from './given/a_composer_in_the_dom';

const alex = (id: string): MentionCandidate => ({
    id,
    name: 'Alex',
    hasAvatar: false,
    kind: ChatAuthorKind.User,
});

describe('when picking one of two candidates with the same name', () => {
    let composer: ComposerInTheDom;
    let sentMentions: MentionCandidate[] | undefined;

    beforeEach(async () => {
        sentMentions = undefined;
        composer = await render(
            createElement(ChatComposer, {
                mentionCandidates: [alex('alex-1'), alex('alex-2')],
                onSend: (_text: string, mentions: MentionCandidate[]) => {
                    sentMentions = mentions;
                },
            }),
        );
        await typeInto(
            document.querySelector<HTMLTextAreaElement>('.chat-composer__input')!,
            'ask @Al',
        );
        await click(document.querySelectorAll<HTMLButtonElement>('.mention-suggestions__item')[1]);
        await click(document.querySelector<HTMLButtonElement>('.chat-composer__send')!);
    });

    afterEach(async () => {
        await unmount(composer);
    });

    it('should send the candidate that was picked', () => {
        sentMentions!.should.have.lengthOf(1);
        sentMentions![0].id.should.equal('alex-2');
    });
});

describe('when the first of two picked same-name mentions is deleted', () => {
    let composer: ComposerInTheDom;
    let sentMentions: MentionCandidate[] | undefined;

    beforeEach(async () => {
        sentMentions = undefined;
        composer = await render(
            createElement(ChatComposer, {
                mentionCandidates: [alex('alex-1'), alex('alex-2')],
                onSend: (_text: string, mentions: MentionCandidate[]) => {
                    sentMentions = mentions;
                },
            }),
        );
        const textarea = document.querySelector<HTMLTextAreaElement>('.chat-composer__input')!;
        await typeInto(textarea, '@Al');
        await click(document.querySelectorAll<HTMLButtonElement>('.mention-suggestions__item')[0]);
        await typeInto(textarea, '@Alex @Al');
        await click(document.querySelectorAll<HTMLButtonElement>('.mention-suggestions__item')[1]);
        // Delete the first "@Alex ", leaving the caret where the deletion happened.
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
                textarea,
                '@Alex ',
            );
            textarea.setSelectionRange(0, 0);
            textarea.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await click(document.querySelector<HTMLButtonElement>('.chat-composer__send')!);
    });

    afterEach(async () => {
        await unmount(composer);
    });

    it('should send the candidate whose mention remains', () =>
        (sentMentions ?? []).map((candidate) => candidate.id).should.deep.equal(['alex-2']));
});

describe('when a picked same-name mention is selected and replaced by pasting the same text', () => {
    let composer: ComposerInTheDom;
    let sentMentions: MentionCandidate[] | undefined;

    beforeEach(async () => {
        sentMentions = undefined;
        composer = await render(
            createElement(ChatComposer, {
                mentionCandidates: [alex('alex-1'), alex('alex-2')],
                onSend: (_text: string, mentions: MentionCandidate[]) => {
                    sentMentions = mentions;
                },
            }),
        );
        const textarea = document.querySelector<HTMLTextAreaElement>('.chat-composer__input')!;
        await typeInto(textarea, '@Al');
        await click(document.querySelectorAll<HTMLButtonElement>('.mention-suggestions__item')[1]);
        // Select the whole "@Alex " and paste "@Alex hi " over it, as a browser reports it:
        // beforeinput with the selection in place, then the input event.
        await act(async () => {
            textarea.setSelectionRange(0, 6);
            textarea.dispatchEvent(new Event('beforeinput', { bubbles: true }));
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
                textarea,
                '@Alex hi ',
            );
            textarea.setSelectionRange(9, 9);
            textarea.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await click(document.querySelector<HTMLButtonElement>('.chat-composer__send')!);
    });

    afterEach(async () => {
        await unmount(composer);
    });

    it('should not send the candidate that was picked before the paste', () =>
        (sentMentions ?? []).should.have.lengthOf(0));
});
