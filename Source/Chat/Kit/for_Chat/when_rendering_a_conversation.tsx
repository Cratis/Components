// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Guid } from '@cratis/fundamentals';
import { Chat, type ChatProps } from '../Chat';
import { ChatAuthorKind } from '../ChatAuthorKind';
import type { ChatMessage } from '../ChatMessage';
import type { ChatTypingAuthor } from '../ChatTypingAuthor';
import { ChatVariant } from '../ChatVariant';

const messageFrom = (authorName: string, text: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
    id: Guid.create(),
    authorId: Guid.create(),
    authorName,
    authorInitials: authorName[0],
    hasAvatar: false,
    authorKind: ChatAuthorKind.Human,
    text,
    timestamp: new Date(),
    ...extra,
});

const typist = (name: string): ChatTypingAuthor => ({ id: name, name, hasAvatar: false, kind: ChatAuthorKind.Human });

const render = (props: Partial<ChatProps> = {}) =>
    renderToStaticMarkup(
        <Chat messages={[]} onSend={() => undefined} onClose={() => undefined} {...props} />,
    );

describe('when rendering a conversation', () => {
    describe('with no messages in the floating variant', () => {
        let html: string;
        beforeEach(() => {
            html = render();
        });

        it('should show the default title', () => html.should.contain('Comments'));
        it('should offer to close the panel', () => html.should.contain('aria-label="Close panel"'));
        it('should say there are no comments yet', () => html.should.contain('No comments yet. Be the first!'));
        it('should not mark the panel as docked', () => html.should.not.contain('chat-panel--docked'));
    });

    describe('with label overrides', () => {
        let html: string;
        beforeEach(() => {
            html = render({ labels: { title: 'Notes', close: 'Shut', closePanel: 'Shut notes', noComments: 'Nothing here' } });
        });

        it('should show the overridden title', () => html.should.contain('Notes'));
        it('should use the overridden close tooltip', () => html.should.contain('title="Shut"'));
        it('should use the overridden close label', () => html.should.contain('aria-label="Shut notes"'));
        it('should use the overridden empty text', () => html.should.contain('Nothing here'));
    });

    describe('with an explicit title and label title', () => {
        it('should prefer the explicit title', () =>
            render({ title: 'Explicit', labels: { title: 'Label' } }).should.contain('Explicit'));
    });

    describe('in the docked variant', () => {
        let html: string;
        beforeEach(() => {
            html = render({ variant: ChatVariant.Docked });
        });

        it('should mark the panel as docked', () => html.should.contain('chat-panel--docked'));
        it('should leave the heading to its container', () => html.should.not.contain('chat-panel-header'));
    });

    describe('with a failed turn among messages', () => {
        let html: string;
        beforeEach(() => {
            html = render({
                messages: [
                    messageFrom('Ada', 'Hello there'),
                    messageFrom('Modeler', '', { authorKind: ChatAuthorKind.Agent, failureDetail: 'Boom' }),
                ],
            });
        });

        it('should render the message text', () => html.should.contain('Hello there'));
        it('should render the failed turn in place of an answer', () => html.should.contain('Modeler could not answer'));
        it('should show a relative timestamp', () => html.should.contain('just now'));
        it('should not say there are no comments', () => html.should.not.contain('No comments yet'));
    });

    describe('with authors typing', () => {
        it('should name a single typist', () =>
            render({ typingAuthors: [typist('Ada')] }).should.contain('Ada is typing'));
        it('should name two typists', () =>
            render({ typingAuthors: [typist('Ada'), typist('Bob')] }).should.contain('Ada and Bob are typing'));
        it('should summarize three or more typists', () =>
            render({ typingAuthors: [typist('Ada'), typist('Bob'), typist('Cy')] }).should.contain('Several people are typing'));
        it('should use overridden typing labels', () =>
            render({ typingAuthors: [typist('Ada')], labels: { typing: '{name} writes' } }).should.contain('Ada writes'));
    });
});
