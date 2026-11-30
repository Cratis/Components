// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createElement } from 'react';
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
    kind: ChatAuthorKind.Person,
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
