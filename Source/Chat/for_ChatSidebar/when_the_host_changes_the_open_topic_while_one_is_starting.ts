// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act, createElement, useLayoutEffect } from 'react';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { ChatSidebar, type ChatSidebarProps } from '../ChatSidebar';
import type { ChatIdentifier } from '../ChatIdentifier';
import type { ChatMessage } from '../ChatMessage';
import type { ChatTopic } from '../ChatTopic';
import {
    click,
    pressEnter,
    render,
    typeInto,
    unmount,
    type ChatSidebarInTheDom,
} from './given/a_chat_sidebar_in_the_dom';

const topicA: ChatTopic = { id: 'topic-a', name: 'Topic A' };
const topicB: ChatTopic = { id: 'topic-b', name: 'Topic B' };
const composerInput = () =>
    document.querySelector<HTMLTextAreaElement>('.chat-composer__input')!;

describe('when the host changes the open topic while another topic is still starting', () => {
    let sidebar: ChatSidebarInTheDom;
    let finishStarting: (id: ChatIdentifier) => void;
    let sentIn: ChatIdentifier | undefined;
    let selectedByAutomaticSelection: ChatIdentifier | undefined;

    const sidebarProps = (selectedTopicId: ChatIdentifier | null): ChatSidebarProps<ChatMessage, ChatTopic> => ({
        open: true,
        onClose: () => {},
        topics: [topicA, topicB],
        messages: [],
        selectedTopicId,
        onTopicSelected: (id) => {
            selectedByAutomaticSelection = id;
        },
        onStartTopic: () =>
            new Promise<ChatIdentifier>((resolve) => {
                finishStarting = resolve;
            }),
        onSendMessage: (topicId: ChatIdentifier) => {
            sentIn = topicId;
        },
    });

    beforeEach(async () => {
        sentIn = undefined;
        selectedByAutomaticSelection = undefined;
        sidebar = await render(createElement(ChatSidebar, sidebarProps(null)));
        await click(document.querySelector<HTMLElement>('.cratis-chat-topics__start')!);
        await act(async () => {
            sidebar.root.render(
                createElement(
                    CratisComponentsProvider,
                    null,
                    createElement(ChatSidebar, sidebarProps('topic-a')),
                ),
            );
        });
        await typeInto(composerInput(), 'a draft for topic A');
        await act(async () => {
            finishStarting('topic-b');
        });
        await pressEnter(composerInput());
    });

    afterEach(async () => {
        await unmount(sidebar);
    });

    it('should not report the late topic as selected', () =>
        (selectedByAutomaticSelection === undefined).should.be.true);
    it('should keep the draft in the topic the host opened', () =>
        String(sentIn).should.equal('topic-a'));
});

describe('when the host switches the open topic', () => {
    let sidebar: ChatSidebarInTheDom;

    const props = (selectedTopicId: ChatIdentifier): ChatSidebarProps<ChatMessage, ChatTopic> => ({
        open: true,
        onClose: () => {},
        topics: [topicA, topicB],
        messages: [],
        selectedTopicId,
        onSendMessage: () => {},
    });

    beforeEach(async () => {
        sidebar = await render(createElement(ChatSidebar, props('topic-a')));
        await typeInto(composerInput(), 'a draft for topic A');
        await act(async () => {
            sidebar.root.render(
                createElement(CratisComponentsProvider, null, createElement(ChatSidebar, props('topic-b'))),
            );
        });
    });

    afterEach(async () => {
        await unmount(sidebar);
    });

    it('should not carry the draft into the other topic', () =>
        composerInput().value.should.equal(''));
});

describe('when the start resolves while the host commits a change of the open topic', () => {
    let sidebar: ChatSidebarInTheDom;
    let finishStarting: (id: ChatIdentifier) => void;
    let selectedByLateStart: ChatIdentifier | undefined;

    const props = (selectedTopicId: ChatIdentifier | null): ChatSidebarProps<ChatMessage, ChatTopic> => ({
        open: true,
        onClose: () => {},
        topics: [topicA, topicB],
        messages: [],
        selectedTopicId,
        onTopicSelected: (id) => {
            selectedByLateStart = id;
        },
        onStartTopic: () =>
            new Promise<ChatIdentifier>((resolve) => {
                finishStarting = resolve;
            }),
        onSendMessage: () => {},
    });

    // The host finishes its own work in the same commit that opens the topic.
    const Host = ({ selectedTopicId }: { selectedTopicId: ChatIdentifier | null }) => {
        useLayoutEffect(() => {
            if (selectedTopicId !== null) {
                finishStarting('topic-b');
            }
        }, [selectedTopicId]);
        return createElement(ChatSidebar, props(selectedTopicId));
    };

    beforeEach(async () => {
        selectedByLateStart = undefined;
        sidebar = await render(createElement(Host, { selectedTopicId: null }));
        await click(document.querySelector<HTMLElement>('.cratis-chat-topics__start')!);
        await act(async () => {
            sidebar.root.render(
                createElement(
                    CratisComponentsProvider,
                    null,
                    createElement(Host, { selectedTopicId: 'topic-a' }),
                ),
            );
        });
    });

    afterEach(async () => {
        await unmount(sidebar);
    });

    it('should not select the late topic', () =>
        (selectedByLateStart === undefined).should.be.true);
});
