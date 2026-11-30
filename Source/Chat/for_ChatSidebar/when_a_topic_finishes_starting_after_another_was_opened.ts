// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act, createElement } from 'react';
import { ChatSidebar } from '../ChatSidebar';
import type { ChatIdentifier } from '../ChatIdentifier';
import type { ChatTopic } from '../ChatTopic';
import {
    click,
    pressEnter,
    render,
    typeInto,
    unmount,
    type ChatSidebarInTheDom,
} from './given/a_chat_sidebar_in_the_dom';

describe('when a topic finishes starting after another topic was opened', () => {
    let sidebar: ChatSidebarInTheDom;
    let finishStarting: (id: ChatIdentifier) => void;
    let sentIn: ChatIdentifier | undefined;
    const existing: ChatTopic = { id: 'topic-a', name: 'Existing topic' };
    const created: ChatTopic = { id: 'topic-b', name: 'Created topic' };

    beforeEach(async () => {
        sentIn = undefined;
        sidebar = await render(
            createElement(ChatSidebar, {
                open: true,
                onClose: () => {},
                topics: [existing, created],
                messages: [],
                onStartTopic: () =>
                    new Promise<ChatIdentifier>((resolve) => {
                        finishStarting = resolve;
                    }),
                onSendMessage: (topicId: ChatIdentifier) => {
                    sentIn = topicId;
                },
            }),
        );

        await click(
            document.querySelector<HTMLElement>('.cratis-chat-topics__start')!,
        );
        await click(
            Array.from(document.querySelectorAll<HTMLElement>('.cratis-chat-topics__topic'))
                .find((element) => element.textContent?.includes('Existing topic'))!,
        );
        await typeInto(
            document.querySelector<HTMLTextAreaElement>('.chat-composer__input')!,
            'a draft for the topic I opened',
        );
        await act(async () => {
            finishStarting('topic-b');
        });
        await pressEnter(document.querySelector<HTMLTextAreaElement>('.chat-composer__input')!);
    });

    afterEach(async () => {
        await unmount(sidebar);
    });

    it('should keep the draft in the topic the user opened', () =>
        String(sentIn).should.equal('topic-a'));
});
