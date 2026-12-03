// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useChatText } from './useChatText';
import type { ChatTopicListLabels } from './ChatTopicList';
import { ChatStatus } from './ChatStatus';

interface ChatTopicEmptyMessageProps {
    status: ChatStatus;
    labels?: ChatTopicListLabels;
}

const StatusText = ({ status, labels }: ChatTopicEmptyMessageProps) => {
    const text = useChatText();
    if (status === ChatStatus.Loading) {
        return <span key={status} role='status'>{text('components.chat.chatTopicList.loading', labels?.loading)}</span>;
    }
    if (status === ChatStatus.Failed) {
        return <span key={status} role='alert'>{text('components.chat.chatTopicList.failed', labels?.failed)}</span>;
    }
    if (status === ChatStatus.Unauthorized) {
        return <span key={status} role='alert'>{text('components.chat.chatTopicList.unauthorized', labels?.unauthorized)}</span>;
    }
    return <>{text('components.chat.chatTopicList.empty', labels?.empty)}</>;
};

export const ChatTopicEmptyMessage = (props: ChatTopicEmptyMessageProps) => (
    <p className='cratis-chat-topics__empty'>
        <StatusText {...props} />
    </p>
);
