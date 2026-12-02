// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { ObservableQueryFor, QueryInstanceCache, QueryResult, type ObservableQuerySubscription } from '@cratis/arc/queries';
import { QueryInstanceCacheContext } from '@cratis/arc.react/queries';
import type { ChatIdentifier } from '../ChatIdentifier';
import type { ChatMessage } from '../ChatMessage';
import type { ChatTopic } from '../ChatTopic';
import { ChatSidebarForObservableQueries } from '../ChatSidebarForObservableQueries';
import { click, render, unmount, type ChatSidebarInTheDom } from '../for_ChatSidebar/given/a_chat_sidebar_in_the_dom';

const topic: ChatTopic = { id: 'topic-1', name: 'Example topic' };
let deliverTopics: (result: QueryResult<ChatTopic[]>) => void;

class TopicsQuery extends ObservableQueryFor<ChatTopic[], object> {
    readonly route = '/api/sample/topics';
    readonly defaultValue: ChatTopic[] = [];
    readonly parameterDescriptors = [];
    get requiredRequestParameters() { return []; }
    constructor() { super(Object, true); }
    override subscribe(callback: (result: QueryResult<ChatTopic[]>) => void): ObservableQuerySubscription<ChatTopic[]> {
        deliverTopics = callback;
        return { unsubscribe: () => undefined } as unknown as ObservableQuerySubscription<ChatTopic[]>;
    }
}

class MessagesQuery extends ObservableQueryFor<ChatMessage[], object> {
    readonly route = '/api/sample/messages';
    readonly defaultValue: ChatMessage[] = [];
    readonly parameterDescriptors = [];
    get requiredRequestParameters() { return []; }
    constructor() { super(Object, true); }
    override subscribe(_callback: (result: QueryResult<ChatMessage[]>) => void): ObservableQuerySubscription<ChatMessage[]> {
        return { unsubscribe: () => undefined } as unknown as ObservableQuerySubscription<ChatMessage[]>;
    }
}

let sidebar: ChatSidebarInTheDom;
let queryCache: QueryInstanceCache;
let selections: [ChatIdentifier | undefined, ChatTopic | undefined][];
let requestedTopicIds: (ChatIdentifier | undefined)[];

beforeEach(async () => {
    selections = [];
    requestedTopicIds = [];
    queryCache = new QueryInstanceCache();
    sidebar = await render(
        <QueryInstanceCacheContext value={queryCache}>
            <ChatSidebarForObservableQueries
                open onClose={() => undefined}
                topicsQuery={TopicsQuery} messagesQuery={MessagesQuery}
                messagesArguments={(topicId) => {
                    requestedTopicIds.push(topicId);
                    return undefined;
                }}
                onTopicSelected={(topicId, selected) => { selections.push([topicId, selected]); }}
                onSendMessage={() => undefined}
            />
        </QueryInstanceCacheContext>,
    );
    await act(async () => { deliverTopics(QueryResult.empty([topic])); });
    await click(document.querySelector<HTMLButtonElement>('.cratis-chat-topics__topic')!);
});

afterEach(async () => {
    await unmount(sidebar);
    queryCache.dispose();
});

describe('when a topic is selected', () => {
    it('should forward the selection to the host', () => {
        selections.length.should.equal(1);
        selections[0][0]!.should.equal('topic-1');
        selections[0][1]!.name!.should.equal('Example topic');
    });

    it('should ask for message arguments for the open topic', () => {
        requestedTopicIds.should.contain('topic-1');
    });
});
