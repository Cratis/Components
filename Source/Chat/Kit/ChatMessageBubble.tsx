// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useChatText, type ChatText } from '../useChatText';
import { useRef, useState, type RefObject } from 'react';
import type { Guid } from '@cratis/fundamentals';
import { AnchoredOverlay } from './AnchoredOverlay';
import { PersonAvatarCircle, type BuildAvatarUrlParams } from './Avatar';
import { ChatAuthorKind } from './ChatAuthorKind';
import type { ChatMessage } from './ChatMessage';
import { findOwnReaction } from './findOwnReaction';
import { MessageReactions } from './MessageReactions';
import { ReactionPicker, type ReactionPickerLabels } from './ReactionPicker';
import { reactionsExcludingUser } from './reactionsExcludingUser';
import { FaBolt, FaReply } from 'react-icons/fa6';
import { describeComponent } from '../../configuration/identity/describeComponent';
import { useComponentPresentation } from '../../configuration/identity/useComponentPresentation';

/** Overrides for the bubble's own labels. Any field left unset falls back to a literal English
 *  default. `{emoji}`/`{name}` placeholders are substituted by the component. */
export interface ChatMessageBubbleLabels {
    /** Tooltip/accessible label when the viewer has already reacted. Defaults to
     *  `'You reacted with {emoji}'`. */
    yourReaction?: string;
    /** Tooltip/accessible label for the reaction button before reacting. Defaults to
     *  `'Add a quick reaction'`. */
    addReaction?: string;
    /** Tooltip/accessible label for the quick-reply button. Defaults to `'Reply to {name}'`. */
    quickReplyTo?: string;
    /** Tooltip/accessible label for the "turn into an action" button. Defaults to
     *  `'Turn into an action'`. */
    convertToAction?: string;
    /** Labels forwarded to the reaction {@link ReactionPicker}. */
    reactionPicker?: ReactionPickerLabels;
}

/**
 * Props for one message bubble in a conversation, with optional quick-reaction and quick-reply
 * affordances. The affordances are opt-in via {@link currentUserId} — a conversation that does not
 * pass it renders exactly as it did before reactions existed.
 */
export interface ChatMessageBubbleProps {
    /** The message to render. */
    message: ChatMessage;

    /** Whether to show the author row above the message — false for a continuation bubble. */
    showAuthor: boolean;

    /** Whether to show the timestamp below the message. */
    showTimestamp: boolean;

    /** The formatted relative timestamp to render when {@link showTimestamp} is true. */
    formattedTimestamp: string;

    /**
     * The identifier of whoever is looking at the conversation. Reactions and quick reply are only
     * offered when this is given — a conversation whose backend cannot yet record a reaction simply
     * does not render the affordance.
     */
    currentUserId?: Guid;

    /** Invoked with the emoji picked for this message, whether given, changed, or taken back. */
    onReact?: (messageId: Guid, emoji: string) => void;

    /** Invoked to prefill the composer with a reply addressed to this message's author. */
    onQuickReply?: (authorName: string) => void;

    /**
     * Invoked to ask for what this message asks for to be carried out. Omit to leave the affordance off.
     */
    onAct?: (messageId: Guid) => void;

    /** Builds the avatar image URL. Omit to always show initials. */
    buildAvatarUrl?: (params: BuildAvatarUrlParams) => string;

    /** Overrides for the bubble's labels. Unset fields fall back to literal English defaults. */
    labels?: ChatMessageBubbleLabels;
}

const renderBubbleAuthor = (
    message: ChatMessage,
    buildAvatarUrl: ChatMessageBubbleProps['buildAvatarUrl'],
) => (
    <div className='chat-bubble-author'>
        <PersonAvatarCircle
            userId={message.authorId}
            name={message.authorName}
            hasAvatar={message.hasAvatar}
            size={22}
            ownerType={message.authorKind === ChatAuthorKind.Agent ? 'Agents' : 'Users'}
            buildAvatarUrl={buildAvatarUrl}
        />
        <span className='chat-bubble-name'>{message.authorName}</span>
    </div>
);

const reactionButtonLabel = (
    ownReaction: ReturnType<typeof findOwnReaction>,
    labels: ChatMessageBubbleLabels | undefined,
    text: ChatText,
) => ownReaction
    ? text('components.chat.chatMessageBubble.yourReaction', labels?.yourReaction, { emoji: ownReaction.emoji })
    : (text('components.chat.chatMessageBubble.addReaction', labels?.addReaction));

const renderQuickReplyAction = (
    message: ChatMessage,
    onQuickReply: NonNullable<ChatMessageBubbleProps['onQuickReply']>,
    labels: ChatMessageBubbleLabels | undefined,
    text: ChatText,
) => (
    <button
        type='button'
        className='chat-bubble-action'
        title={text('components.chat.chatMessageBubble.quickReplyTo', labels?.quickReplyTo, { name: message.authorName })}
        aria-label={text('components.chat.chatMessageBubble.quickReplyTo', labels?.quickReplyTo, { name: message.authorName })}
        onClick={() => onQuickReply(message.authorName)}
    >
        <FaReply aria-hidden='true' />
    </button>
);

const renderActAction = (
    message: ChatMessage,
    onAct: NonNullable<ChatMessageBubbleProps['onAct']>,
    labels: ChatMessageBubbleLabels | undefined,
    text: ChatText,
) => (
    <button
        type='button'
        className='chat-bubble-action'
        title={text('components.chat.chatMessageBubble.convertToAction', labels?.convertToAction)}
        aria-label={text('components.chat.chatMessageBubble.convertToAction', labels?.convertToAction)}
        onClick={() => onAct(message.id)}
    >
        <FaBolt aria-hidden='true' />
    </button>
);

interface BubbleActionsProps extends Pick<ChatMessageBubbleProps, 'message' | 'onQuickReply' | 'onAct' | 'labels'> {
    supportsReactions: boolean;
    text: ChatText;
    ownReaction: ReturnType<typeof findOwnReaction>;
    reactionButtonRef: RefObject<HTMLButtonElement | null>;
    pickerOpen: boolean;
    onTogglePicker: () => void;
}

const renderBubbleActions = ({
    message, onQuickReply, onAct, labels, text, supportsReactions, ownReaction, reactionButtonRef, pickerOpen, onTogglePicker,
}: BubbleActionsProps) => (
    <div className='chat-bubble-actions'>
        {supportsReactions && (
            <button
                ref={reactionButtonRef}
                type='button'
                className={`chat-bubble-action${ownReaction ? ' chat-bubble-action--own-reaction' : ''}`}
                title={reactionButtonLabel(ownReaction, labels, text)}
                aria-label={reactionButtonLabel(ownReaction, labels, text)}
                aria-expanded={pickerOpen}
                onClick={onTogglePicker}
            >
                {ownReaction ? ownReaction.emoji : '☺'}
            </button>
        )}
        {onQuickReply && renderQuickReplyAction(message, onQuickReply, labels, text)}
        {onAct && renderActAction(message, onAct, labels, text)}
    </div>
);

const chatMessageBubbleDescriptor = describeComponent<ChatMessageBubbleProps>('ChatMessageBubble', [
    { name: 'showAuthor', label: 'Show author', type: 'boolean', description: 'Show the author row above the message; off renders a continuation bubble.' },
    { name: 'showTimestamp', label: 'Show timestamp', type: 'boolean', description: 'Show the timestamp below the message.' },
]);

/**
 * One message in a conversation, with the optional quick-reaction and quick-reply affordances a
 * conversation may offer. The affordances are opt-in via {@link ChatMessageBubbleProps.currentUserId} —
 * a conversation that does not pass it renders exactly as it did before reactions existed.
 */
export const ChatMessageBubble = (incoming: ChatMessageBubbleProps) => {
    const text = useChatText();
    const [presented, marker] = useComponentPresentation(chatMessageBubbleDescriptor, incoming);
    const {
        message,
        showAuthor,
        showTimestamp,
        formattedTimestamp,
        currentUserId,
        onReact,
        onQuickReply,
        onAct,
        buildAvatarUrl,
        labels,
    } = presented;
    const [pickerOpen, setPickerOpen] = useState(false);
    const reactionButtonRef = useRef<HTMLButtonElement>(null);
    const supportsReactions = !!currentUserId && !!onReact;
    const showActionsRow = supportsReactions || !!onQuickReply || !!onAct;
    const ownReaction = supportsReactions
        ? findOwnReaction(message.reactions, currentUserId)
        : undefined;
    const otherReactions = supportsReactions
        ? reactionsExcludingUser(message.reactions, currentUserId)
        : [];

    const pick = (emoji: string) => {
        setPickerOpen(false);
        onReact?.(message.id, emoji);
    };

    return (
        <div className={`chat-bubble${showAuthor ? '' : ' chat-bubble--continuation'}`} {...marker}>
            {showAuthor && renderBubbleAuthor(message, buildAvatarUrl)}
            <div className='chat-bubble-body'>
                <div
                    className={`chat-bubble-panel${showActionsRow ? ' chat-bubble-panel--with-actions' : ''}`}
                >
                    <p className='chat-bubble-text'>{message.text}</p>
                    {showActionsRow && renderBubbleActions({
                        message,
                        onQuickReply,
                        onAct,
                        labels,
                        text,
                        supportsReactions,
                        ownReaction,
                        reactionButtonRef,
                        pickerOpen,
                        onTogglePicker: () => setPickerOpen((previous) => !previous),
                    })}
                </div>
                {showTimestamp && (
                    <span className='chat-bubble-time'>{formattedTimestamp}</span>
                )}
                {supportsReactions && <MessageReactions reactions={otherReactions} />}
                {/* Portaled to <body> rather than positioned inside the bubble: the chat panel scrolls,
                    so a picker positioned within it is clipped the moment it reaches the panel's edge. */}
                <AnchoredOverlay
                    anchorRef={reactionButtonRef}
                    open={pickerOpen}
                    side='above'
                    align='right'
                    gap={6}
                >
                    <ReactionPicker
                        ownEmoji={ownReaction?.emoji}
                        reactions={message.reactions}
                        anchorRef={reactionButtonRef}
                        onPick={pick}
                        onDismiss={() => setPickerOpen(false)}
                        labels={labels?.reactionPicker}
                    />
                </AnchoredOverlay>
            </div>
        </div>
    );
};
