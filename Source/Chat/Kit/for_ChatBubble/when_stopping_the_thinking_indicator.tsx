// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { expect } from 'chai';
import { afterEach, describe, it, vi } from 'vitest';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../../../Common/for_Primitives/given/a_primitive_dom';
import { ChatBubble } from '../ChatBubble';

describe('when stopping the thinking indicator', () => {
    let mounted: MountedPrimitive;
    const timestamp = new Date('2026-01-01T00:00:00Z');
    const render = (showThinkingBubbles: boolean) => (
        <ChatBubble
            authorId='demo-assistant'
            authorName='Demo Assistant'
            hasAvatar={false}
            previewTimestamp={timestamp}
            showThinkingBubbles={showThinkingBubbles}
        />
    );
    const indicator = () => mounted.container.querySelector('.thinking-bubbles');
    const completeAnimation = async () => {
        // React uses the prefixed event in jsdom, which has no AnimationEvent.
        await act(async () => indicator()!.dispatchEvent(new Event('webkitAnimationEnd', { bubbles: true })));
    };
    const update = async (show: boolean) => {
        await act(async () => mounted.root.render(render(show)));
    };

    afterEach(async () => {
        await unmountPrimitive(mounted);
        vi.restoreAllMocks();
    });

    it('should keep the indicator visible until its exit animation ends', async () => {
        mounted = await mountPrimitive(render(true));
        expect(indicator()).not.to.equal(null);
        await update(false);
        expect(indicator()).not.to.equal(null);
        await completeAnimation();
        expect(indicator()).to.equal(null);
    });

    it('should keep showing the indicator if thinking resumes during its exit', async () => {
        mounted = await mountPrimitive(render(true));
        await update(false);
        await update(true);
        await completeAnimation();
        expect(indicator()).not.to.equal(null);
    });

    it('should refresh the hover preview when its exit animation ends', async () => {
        const now = vi.spyOn(Date, 'now').mockReturnValue(timestamp.getTime());
        mounted = await mountPrimitive(render(true));
        await act(async () => mounted.container.firstElementChild!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
        await update(false);
        expect(mounted.container.textContent).to.include('just now');
        now.mockReturnValue(timestamp.getTime() + 120_000);
        await completeAnimation();
        expect(mounted.container.textContent).to.include('2m ago');
    });
});
