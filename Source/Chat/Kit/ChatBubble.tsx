// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type React from 'react';
import { useState } from 'react';
import type { Guid } from '@cratis/fundamentals';
import { PersonAvatarCircle, getAvatarColor, type BuildAvatarUrlParams } from './Avatar';
import { ChatBubblePreview } from './ChatBubblePreview';
import { ChatThinkingBubbles } from './ChatThinkingBubbles';
import { useThinkingBubbles } from './useThinkingBubbles';

/**
 * Props for a canvas-rendered chat bubble avatar with hover preview and optional thinking indicator.
 * Shows the author's avatar circle with an optional selection ring, animated thinking dots, and a
 * hover card previewing the conversation state.
 */
export interface ChatBubbleProps {
    /** The identifier of the person this bubble represents. */
    authorId: Guid | string;

    /** The person's display name, used for the avatar and preview. */
    authorName: string;

    /** Whether the person has an uploaded avatar image. */
    hasAvatar: boolean;

    /** The avatar circle's diameter in pixels. Defaults to `56`. */
    size?: number;

    /** Whether to suppress the hover preview card. Defaults to `false`. */
    suppressPreview?: boolean;

    /** The most recent message text shown in the preview. */
    previewMessage?: string;

    /** The timestamp of the most recent message shown in the preview. */
    previewTimestamp?: Date;

    /** The number of replies shown in the preview. */
    replyCount?: number;

    /** Whether to show the animated thinking-bubble indicator. Defaults to `false`. */
    showThinkingBubbles?: boolean;

    /** Whether to show the selection ring around the avatar. Defaults to `false`. */
    selected?: boolean;

    /** Builds the avatar image URL. Omit to always show initials — see {@link PersonAvatarCircleProps}. */
    buildAvatarUrl?: (params: BuildAvatarUrlParams) => string;
}

/**
 * A canvas-rendered chat bubble avatar with hover preview and optional thinking indicator. Shows
 * the author's avatar circle with an optional selection ring, animated thinking dots trailing
 * down-right, and a hover card previewing the conversation state.
 */
export const ChatBubble: React.FC<ChatBubbleProps> = ({
    authorId,
    authorName,
    hasAvatar,
    size = 56,
    suppressPreview = false,
    previewMessage,
    previewTimestamp,
    replyCount,
    showThinkingBubbles = false,
    selected = false,
    buildAvatarUrl,
}) => {
    const [isHovered, setIsHovered] = useState(false);
    // The thinking dots always use the person's deterministic color, even when an avatar image is
    // shown, so they stay visually tied to the person rather than picking up an unrelated color.
    const color = getAvatarColor(authorId.toString());
    const thinking = useThinkingBubbles(showThinkingBubbles);

    return (
        <div
            style={{ position: 'relative', width: size, height: size }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Avatar circle */}
            <div
                style={{
                    width: size,
                    height: size,
                    borderRadius: '50%',
                    boxShadow: selected
                        ? `inset 0 0 0 3px var(--cratis-primary-color), 0 4px 12px rgba(0, 0, 0, 0.22)`
                        : '0 4px 12px rgba(0, 0, 0, 0.22)',
                    position: 'relative',
                }}
            >
                <PersonAvatarCircle
                    userId={authorId}
                    name={authorName}
                    hasAvatar={hasAvatar}
                    size={size}
                    avatarSize='Medium'
                    buildAvatarUrl={buildAvatarUrl}
                />
            </div>

            {thinking.visible && (
                <ChatThinkingBubbles
                    exiting={thinking.exiting}
                    size={size}
                    color={color}
                    onAnimationEnd={thinking.handleAnimationEnd}
                />
            )}
            {isHovered && !suppressPreview && (
                <ChatBubblePreview
                    authorId={authorId}
                    authorName={authorName}
                    hasAvatar={hasAvatar}
                    buildAvatarUrl={buildAvatarUrl}
                    previewMessage={previewMessage}
                    previewTimestamp={previewTimestamp}
                    replyCount={replyCount}
                />
            )}
        </div>
    );
};
