// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useChatText, type ChatText } from './useChatText';
import type { ReactNode } from 'react';
import { classNames } from '../ClassNames/classNames';
import { useCratisIcon } from '../configuration/useCratisIcon';
import type { ChatSidebarLabels, ChatSidebarParts } from './ChatSidebar';
import type { ChatTopic } from './ChatTopic';

interface ChatSidebarHeaderProps<TTopic extends ChatTopic> {
    openTopicId: unknown;
    openTopic: TTopic | undefined;
    unnamed: (topic: TTopic) => boolean;
    headerActions: ReactNode;
    labels?: ChatSidebarLabels;
    pt?: ChatSidebarParts;
    onBack: () => void;
    onClose: () => void;
}

const BackIcon = () => (
    <svg
        width='14'
        height='14'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2.5'
        aria-hidden='true'
    >
        <line x1='19' y1='12' x2='5' y2='12' />
        <polyline points='12 19 5 12 12 5' />
    </svg>
);

const findNamedTopic = <TTopic extends ChatTopic>(topic: TTopic | undefined, unnamed: (topic: TTopic) => boolean) =>
    topic && !unnamed(topic) ? topic : undefined;

const resolveTitle = (
    isListShown: boolean,
    openTopic: ChatTopic | undefined,
    labels: ChatSidebarLabels | undefined,
    text: ChatText,
) => {
    if (isListShown) return text('components.chat.chatSidebar.topics', labels?.topics);
    return openTopic?.name ?? text('components.chat.chatSidebar.unnamedTopic', labels?.unnamedTopic);
};

interface HeaderButtonProps {
    label: string;
    pt?: ChatSidebarParts;
    onClick: () => void;
}

const BackButton = ({ label, pt, onClick }: HeaderButtonProps) => (
    <button
        {...pt?.back}
        type='button'
        className={classNames('cratis-chat-sidebar__back', pt?.back?.className)}
        data-cratis-part='back'
        title={label}
        aria-label={label}
        onClick={onClick}
    >
        <BackIcon />
    </button>
);

const CloseButton = ({ label, pt, onClick }: HeaderButtonProps) => {
    const icon = useCratisIcon();
    return (
        <button
            {...pt?.close}
            type='button'
            className={classNames('cratis-chat-sidebar__close', pt?.close?.className)}
            data-cratis-part='close'
            aria-label={label}
            onClick={onClick}
        >
            <span aria-hidden='true'>{icon('close', '×')}</span>
        </button>
    );
};

interface TitleProps {
    isPending: boolean;
    pt?: ChatSidebarParts;
    children: ReactNode;
}

const Title = ({ isPending, pt, children }: TitleProps) => (
    <h2
        {...pt?.title}
        className={classNames(
            'cratis-chat-sidebar__title',
            isPending ? 'cratis-chat-sidebar__title--pending' : undefined,
            pt?.title?.className,
        )}
        data-cratis-part='title'
    >
        {children}
    </h2>
);

export const ChatSidebarHeader = <TTopic extends ChatTopic>({
    openTopicId,
    openTopic,
    unnamed,
    headerActions,
    labels,
    pt,
    onBack,
    onClose,
}: ChatSidebarHeaderProps<TTopic>) => {
    const text = useChatText();
    const isListShown = openTopicId === undefined;
    const namedTopic = findNamedTopic(openTopic, unnamed);
    const titleIsPending = !isListShown && !namedTopic;

    return (
        <header
            {...pt?.header}
            className={classNames('cratis-chat-sidebar__header', pt?.header?.className)}
            data-cratis-part='header'
        >
            {!isListShown && <BackButton label={text('components.chat.chatSidebar.back', labels?.back)} pt={pt} onClick={onBack} />}
            <Title isPending={titleIsPending} pt={pt}>
                {resolveTitle(isListShown, namedTopic, labels, text)}
            </Title>
            {headerActions}
            <CloseButton label={text('components.chat.chatSidebar.close', labels?.close)} pt={pt} onClick={onClose} />
        </header>
    );
};
