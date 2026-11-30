// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

interface ChatThinkingBubblesProps {
    exiting: boolean;
    size: number;
    color: string;
    onAnimationEnd: () => void;
}

export function ChatThinkingBubbles({ exiting, size, color, onAnimationEnd }: ChatThinkingBubblesProps) {
    const dotSize1 = Math.max(8, Math.round(size * 0.2));
    const dotSize2 = Math.max(5, Math.round(size * 0.12));

    return (
        <div
            className={`thinking-bubbles ${exiting ? 'thinking-bubbles--exiting' : 'thinking-bubbles--entering'}`}
            onAnimationEnd={onAnimationEnd}
            aria-hidden='true'
        >
            <div
                className='thinking-dot thinking-dot--1'
                style={{
                    width: dotSize1,
                    height: dotSize1,
                    background: color,
                    top: Math.round(size * 0.94),
                    left: Math.round(size * 0.82),
                }}
            />
            <div
                className='thinking-dot thinking-dot--2'
                style={{
                    width: dotSize2,
                    height: dotSize2,
                    background: color,
                    top: Math.round(size * 1.22),
                    left: Math.round(size * 1.02),
                }}
            />
        </div>
    );
}
