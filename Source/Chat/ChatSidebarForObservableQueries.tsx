// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { Constructor } from '@cratis/fundamentals';
import type { IObservableQueryFor, QueryResultWithState } from '@cratis/arc/queries';
import { useObservableQuery } from '@cratis/arc.react/queries';
import { QueryStatus } from '../QueryStatus/QueryStatus';
import { resolveQueryStatus } from '../QueryStatus/resolveQueryStatus';
import { ChatSidebar, type ChatSidebarProps } from './ChatSidebar';
import { chatIdentifierString, type ChatIdentifier } from './ChatIdentifier';
import type { ChatMessage } from './ChatMessage';
import type { ChatTopic } from './ChatTopic';
import { ChatStatus } from './ChatStatus';

const chatStatusByQueryStatus: Record<QueryStatus, ChatStatus> = {
    [QueryStatus.Ready]: ChatStatus.Ready,
    [QueryStatus.Loading]: ChatStatus.Loading,
    [QueryStatus.Failed]: ChatStatus.Failed,
    [QueryStatus.Unauthorized]: ChatStatus.Unauthorized,
};

const resolveChatStatus = (result: Parameters<typeof resolveQueryStatus>[0]): ChatStatus =>
    chatStatusByQueryStatus[resolveQueryStatus(result)];

interface QuerySnapshot {
    queryKey: string;
    status: ChatStatus;
}

interface TopicsSnapshot<TTopic> extends QuerySnapshot {
    topics: TTopic[];
}

interface MessagesSnapshot<TMessage> extends QuerySnapshot {
    messages: TMessage[];
}

const resultItems = <TItem,>(result: QueryResultWithState<TItem[]>): TItem[] =>
    Array.isArray(result.data) ? result.data : [];

const hasSameTopics = <TTopic,>(previous: TTopic[], topics: TTopic[]): boolean =>
    previous === topics || (previous.length === 0 && topics.length === 0);

const isUnchangedTopicsSnapshot = <TTopic,>(
    previous: TopicsSnapshot<TTopic> | undefined,
    next: TopicsSnapshot<TTopic>,
): previous is TopicsSnapshot<TTopic> =>
    previous?.queryKey === next.queryKey &&
    previous.status === next.status &&
    hasSameTopics(previous.topics, next.topics);

const snapshotForKey = <TSnapshot extends QuerySnapshot>(
    queryKey: string | undefined,
    snapshot: TSnapshot | undefined,
): TSnapshot | undefined => (queryKey === snapshot?.queryKey ? snapshot : undefined);

const messagesQueryKeyFor = (
    selectedId: ChatIdentifier | undefined,
    messagesQueryArguments: object | undefined,
): string | undefined => {
    if (selectedId === undefined || messagesQueryArguments === undefined) return undefined;
    return JSON.stringify([chatIdentifierString(selectedId), serializeArguments(messagesQueryArguments)]);
};

const resolveMessagesStatus = (
    messagesQueryKey: string | undefined,
    currentMessages: QuerySnapshot | undefined,
): ChatStatus => {
    if (messagesQueryKey === undefined) return ChatStatus.Ready;
    return currentMessages?.status ?? ChatStatus.Loading;
};

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const serializeArguments = (args?: object): string => {
    if (!args || Object.keys(args).length === 0) return '';
    // Use Arc's sorted, JSON-serialized argument values as the subscription identity.
    const sorted = Object.keys(args).sort().reduce<Record<string, unknown>>((entries, key) => {
        entries[key] = (args as Record<string, unknown>)[key];
        return entries;
    }, {});
    return JSON.stringify(sorted);
};

const KeyedQuerySubscriber = <
    TData,
    TQuery extends IObservableQueryFor<TData, TArguments>,
    TArguments extends object,
>({
    query, args, queryKey, onResult,
}: {
    query: Constructor<TQuery>;
    args?: TArguments;
    queryKey: string;
    onResult: (queryKey: string, result: QueryResultWithState<TData>) => void;
}) => {
    const [result] = useObservableQuery<TData, TQuery, TArguments>(query, args);
    useIsomorphicLayoutEffect(() => { onResult(queryKey, result); }, [queryKey, result, onResult]);
    return null;
};

/**
 * Props for {@link ChatSidebarForObservableQueries}.
 * @typeParam TMessage The message type the messages query returns — anything extending {@link ChatMessage}.
 * @typeParam TTopic The topic type the topics query returns — anything extending {@link ChatTopic}.
 * @typeParam TTopicsQuery The observable query delivering the topics.
 * @typeParam TMessagesQuery The observable query delivering the open topic's messages.
 * @typeParam TTopicsArguments The topics query's argument type.
 * @typeParam TMessagesArguments The messages query's argument type.
 */
export interface ChatSidebarForObservableQueriesProps<
    TMessage extends ChatMessage,
    TTopic extends ChatTopic,
    TTopicsQuery extends IObservableQueryFor<TTopic[], TTopicsArguments>,
    TMessagesQuery extends IObservableQueryFor<TMessage[], TMessagesArguments>,
    TTopicsArguments extends object = object,
    TMessagesArguments extends object = object,
> extends Omit<
    ChatSidebarProps<TMessage, TTopic>,
    'topics' | 'messages' | 'selectedTopicId' | 'topicsStatus' | 'messagesStatus'
> {
    /** The observable query delivering the topics. */
    topicsQuery: Constructor<TTopicsQuery>;

    /** Arguments for the topics query, when it takes any. */
    topicsArguments?: TTopicsArguments;

    /** The observable query delivering the open topic's messages. */
    messagesQuery: Constructor<TMessagesQuery>;

    /**
     * Arguments for the messages query, derived from the open topic. Answer undefined while no
     * topic is open — the messages query is not subscribed until there is one.
     * @param topicId The identifier of the open topic, or undefined for none.
     * @returns The arguments, or undefined to hold the subscription.
     */
    messagesArguments: (
        topicId: ChatIdentifier | undefined,
    ) => TMessagesArguments | undefined;
}

/**
 * The {@link ChatSidebar} bound to real-time Cratis Arc observable queries — one for the topics,
 * one for the open topic's messages — so both stay current as the read models change
 * server-side. This is a thin, optional convenience on top of the pure {@link ChatSidebar}: every
 * callback contract (sending, starting topics, naming, authors, actions, mentions) is exactly
 * the same, and a host that prefers to own its subscriptions uses {@link ChatSidebar} directly.
 */
export const ChatSidebarForObservableQueries = <
    TMessage extends ChatMessage,
    TTopic extends ChatTopic,
    TTopicsQuery extends IObservableQueryFor<TTopic[], TTopicsArguments>,
    TMessagesQuery extends IObservableQueryFor<TMessage[], TMessagesArguments>,
    TTopicsArguments extends object = object,
    TMessagesArguments extends object = object,
>({
    topicsQuery,
    topicsArguments,
    messagesQuery,
    messagesArguments,
    onTopicSelected,
    ...sidebar
}: ChatSidebarForObservableQueriesProps<
    TMessage,
    TTopic,
    TTopicsQuery,
    TMessagesQuery,
    TTopicsArguments,
    TMessagesArguments
>) => {
    const [selectedId, setSelectedId] = useState<ChatIdentifier | undefined>(undefined);
    const [topicsSnapshot, setTopicsSnapshot] = useState<TopicsSnapshot<TTopic>>();
    const onTopicsResult = useCallback((queryKey: string, result: QueryResultWithState<TTopic[]>) => {
        const next = { queryKey, topics: resultItems(result), status: resolveChatStatus(result) };
        setTopicsSnapshot((previous) => (isUnchangedTopicsSnapshot(previous, next) ? previous : next));
    }, []);
    const [messagesSnapshot, setMessagesSnapshot] = useState<MessagesSnapshot<TMessage>>();
    const onMessagesResult = useCallback((queryKey: string, result: QueryResultWithState<TMessage[]>) => {
        setMessagesSnapshot({
            queryKey,
            messages: resultItems(result),
            status: resolveChatStatus(result),
        });
    }, []);

    const topicsQueryKey = serializeArguments(topicsArguments);
    const currentTopics = snapshotForKey(topicsQueryKey, topicsSnapshot);
    const messagesQueryArguments = messagesArguments(selectedId);
    const messagesQueryKey = messagesQueryKeyFor(selectedId, messagesQueryArguments);
    const currentMessages = snapshotForKey(messagesQueryKey, messagesSnapshot);

    return (
        <>
            <KeyedQuerySubscriber<TTopic[], TTopicsQuery, TTopicsArguments>
                key={topicsQueryKey}
                query={topicsQuery}
                args={topicsArguments}
                queryKey={topicsQueryKey}
                onResult={onTopicsResult}
            />
            {messagesQueryKey !== undefined && messagesQueryArguments !== undefined && (
                <KeyedQuerySubscriber<TMessage[], TMessagesQuery, TMessagesArguments>
                    key={messagesQueryKey}
                    query={messagesQuery}
                    args={messagesQueryArguments}
                    queryKey={messagesQueryKey}
                    onResult={onMessagesResult}
                />
            )}
            <ChatSidebar<TMessage, TTopic>
                {...sidebar}
                topics={currentTopics?.topics ?? []}
                messages={currentMessages?.messages ?? []}
                topicsStatus={currentTopics?.status ?? ChatStatus.Loading}
                messagesStatus={resolveMessagesStatus(messagesQueryKey, currentMessages)}
                selectedTopicId={selectedId ?? null}
                onTopicSelected={(topicId, topic) => {
                    setSelectedId(topicId);
                    onTopicSelected?.(topicId, topic);
                }}
            />
        </>
    );
};
