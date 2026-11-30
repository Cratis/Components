// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type React from 'react';
import { PersonAvatarCircle } from './Avatar';
import type { ChatBubbleProps } from './ChatBubble';

type PreviewProps = Pick<ChatBubbleProps,
    'authorId' | 'authorName' | 'hasAvatar' | 'buildAvatarUrl' | 'previewMessage' | 'previewTimestamp' | 'replyCount'>;

const FONT: React.CSSProperties = { fontFamily: 'system-ui, sans-serif' };
const PREVIEW_AUTHOR_NAME_MAX_LENGTH = 14;
const PREVIEW_MESSAGE_MAX_LENGTH = 60;

function formatTimestamp(date: Date): string {
    const diffMs = Date.now() - date.getTime();
    const diffMinutes = Math.floor(diffMs / 60_000);
    if (diffMinutes < 1) return 'just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function truncate(text: string, maxLength: number) {
    return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

export function ChatBubblePreview({
    authorId, authorName, hasAvatar, buildAvatarUrl, previewMessage, previewTimestamp, replyCount,
}: PreviewProps) {
    return (
        <div
            style={{
                position: 'absolute',
                top: '50%',
                left: '100%',
                marginLeft: 14,
                transform: 'translateY(-50%)',
                width: 224,
                background: 'var(--cratis-surface-card)',
                border: '1px solid var(--cratis-surface-border)',
                borderRadius: 10,
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
                padding: '10px 12px',
                display: 'flex',
                gap: 10,
                alignItems: 'flex-start',
                pointerEvents: 'none',
                zIndex: 9999,
            }}
        >
            <PersonAvatarCircle
                userId={authorId}
                name={authorName}
                hasAvatar={hasAvatar}
                size={30}
                buildAvatarUrl={buildAvatarUrl}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: 6,
                        marginBottom: 3,
                        flexWrap: 'wrap',
                    }}
                >
                    <span
                        style={{
                            ...FONT,
                            fontSize: 12,
                            fontWeight: 600,
                            color: 'var(--cratis-text-color)',
                        }}
                    >
                        {truncate(authorName, PREVIEW_AUTHOR_NAME_MAX_LENGTH)}
                    </span>
                    {previewTimestamp && (
                        <span
                            style={{
                                ...FONT,
                                fontSize: 10,
                                color: 'var(--cratis-text-color-secondary)',
                            }}
                        >
                            {formatTimestamp(previewTimestamp)}
                        </span>
                    )}
                </div>
                <p
                    style={{
                        ...FONT,
                        fontSize: 11,
                        color: 'var(--cratis-text-color)',
                        margin: '0 0 6px',
                        lineHeight: 1.4,
                    }}
                >
                    {previewMessage ? truncate(previewMessage, PREVIEW_MESSAGE_MAX_LENGTH) : 'No messages yet'}
                </p>
                {replyCount !== undefined && replyCount > 0 && (
                    <span
                        style={{
                            ...FONT,
                            fontSize: 10,
                            color: 'var(--cratis-primary-color)',
                        }}
                    >
                        {replyCount === 1 ? '1 reply' : `${replyCount} replies`}
                    </span>
                )}
            </div>
        </div>
    );
}
