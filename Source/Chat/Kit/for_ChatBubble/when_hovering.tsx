// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { expect } from 'chai';
import { afterEach, describe, it, vi } from 'vitest';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../../../Common/for_Primitives/given/a_primitive_dom';
import { ChatBubble, type ChatBubbleProps } from '../ChatBubble';

describe('when hovering over a chat bubble', () => {
    let mounted: MountedPrimitive;
    const mount = async (props: Partial<ChatBubbleProps> = {}) => {
        mounted = await mountPrimitive(
            <ChatBubble authorId='demo-assistant' authorName='Demo Assistant' hasAvatar={false} {...props} />,
        );
    };
    const mouse = async (type: 'mouseover' | 'mouseout') => {
        await act(async () => mounted.container.firstElementChild!.dispatchEvent(new MouseEvent(type, { bubbles: true })));
    };
    const text = () => mounted.container.textContent;

    afterEach(async () => {
        await unmountPrimitive(mounted);
        vi.restoreAllMocks();
    });

    it('should show an empty preview only while hovered', async () => {
        await mount();
        expect(text()).not.to.include('No messages yet');
        await mouse('mouseover');
        expect(text()).to.include('No messages yet');
        await mouse('mouseout');
        expect(text()).not.to.include('No messages yet');
    });

    it('should hide the preview when it is suppressed', async () => {
        await mount({ suppressPreview: true });
        await mouse('mouseover');
        expect(text()).not.to.include('No messages yet');
    });

    it.each([{ count: 1, label: '1 reply' }, { count: 3, label: '3 replies' }])(
        'should show the latest timestamp and $label with a shortened preview',
        async ({ count, label }) => {
            const message = 'A sample message for a hover preview that is longer than sixty characters.';
            const timestamp = new Date('2026-01-01T00:00:00Z');
            vi.spyOn(Date, 'now').mockReturnValue(timestamp.getTime() + 120_000);
            await mount({
                authorName: 'Demo Assistant Example',
                previewMessage: message,
                previewTimestamp: timestamp,
                replyCount: count,
            });
            await mouse('mouseover');
            expect(text()).to.include('Demo Assistant…');
            expect(text()).to.include(`${message.slice(0, 60)}…`);
            expect(text()).to.include('2m ago');
            expect(text()).to.include(label);
        },
    );
});
