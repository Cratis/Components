// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createElement } from 'react';
import { ChatAuthorKind } from '../Kit/ChatAuthorKind';
import { ChatConversation } from '../ChatConversation';
import type { ChatMessage } from '../ChatMessage';
import {
    render,
    unmount,
    type ConversationInTheDom,
} from './given/a_conversation_in_the_dom';

describe('when rendering a body whose mentions share a name across kinds', () => {
    let conversation: ConversationInTheDom;

    const message: ChatMessage = {
        id: 'message-1',
        topicId: 'topic-1',
        authorId: 'author-1',
        body: 'could @Alex and @Alex and @Sam look at this?',
        timestamp: new Date('2026-08-27T10:00:00Z'),
        mentions: [
            { id: 'agent-1', name: 'Alex', kind: ChatAuthorKind.Agent },
            { id: 'person-1', name: 'Alex', kind: ChatAuthorKind.User },
            { id: 'agent-2', name: 'Sam', kind: ChatAuthorKind.Agent },
        ],
    };

    beforeEach(async () => {
        conversation = await render(
            createElement(ChatConversation, {
                messages: [message],
                onSendMessage: () => {},
                authorOf: () => ({ name: 'Somebody', kind: ChatAuthorKind.User }),
            }),
        );
    });

    afterEach(async () => {
        await unmount(conversation);
    });

    it('should not claim a kind for the ambiguous mentions', () => {
        const mentions = document.querySelectorAll('.cratis-chat-message__mention');
        mentions[0].hasAttribute('data-kind').should.be.false;
        mentions[1].hasAttribute('data-kind').should.be.false;
    });

    it('should still mark a mention whose name is unique', () =>
        document
            .querySelectorAll('.cratis-chat-message__mention')[2]
            .getAttribute('data-kind')!
            .should.equal('agent'));
});
