// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { expect } from 'chai';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { TimeMachine } from '../TimeMachine';
import type { Version } from '../types';

const versionAt = (day: number): Version => ({
    id: `version-${day}`,
    timestamp: new Date(`2024-01-0${day}T13:45:00Z`),
    label: `Version ${day}`,
    content: <div>State {day}</div>,
    events: [],
});

const versions = [versionAt(1), versionAt(2), versionAt(3)];

describe('when navigating TimeMachine versions', () => {
    let container: HTMLDivElement;
    let root: Root;
    let changes: number[];

    const machine = () => container.querySelector<HTMLDivElement>('.time-machine')!;
    const wheel = async (deltaX: number, deltaY = 0) => {
        await act(async () => {
            machine().dispatchEvent(new WheelEvent('wheel', { deltaX, deltaY, bubbles: true, cancelable: true }));
        });
    };
    const click = async (selector: string) => {
        await act(async () => container.querySelector<HTMLButtonElement>(selector)!.click());
    };
    const selectedEntry = () =>
        Array.from(container.querySelectorAll('.timeline-entry')).findIndex((entry) => entry.hasAttribute('data-selected'));

    beforeEach(async () => {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        changes = [];
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
        await act(async () => {
            root.render(
                <CratisComponentsProvider value={{ locale: 'en-US' }}>
                    <TimeMachine versions={versions} scrollSensitivity={50} onVersionChange={(index) => changes.push(index)} />
                </CratisComponentsProvider>,
            );
        });
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
    });

    it('should move forward once the horizontal scroll reaches the sensitivity', async () => {
        await wheel(30);
        expect(changes).to.deep.equal([]);
        await wheel(30);
        expect(changes).to.deep.equal([1]);
        expect(selectedEntry()).to.equal(1);
    });

    it('should use the vertical delta when it dominates', async () => {
        await wheel(0, 60);
        await wheel(0, -60);
        expect(changes).to.deep.equal([1, 0]);
    });

    it('should not move before the first version', async () => {
        await wheel(-60);
        expect(changes).to.deep.equal([]);
        expect(selectedEntry()).to.equal(0);
    });

    it('should not move past the last version', async () => {
        await wheel(60);
        await wheel(60);
        await wheel(60);
        expect(changes).to.deep.equal([1, 2]);
    });

    it('should prevent the page from scrolling while navigating', async () => {
        const event = new WheelEvent('wheel', { deltaX: 10, bubbles: true, cancelable: true });
        await act(async () => {
            machine().dispatchEvent(event);
        });
        expect(event.defaultPrevented).to.equal(true);
    });

    it('should step with the next and previous buttons', async () => {
        await click('.nav-button.next');
        await click('.nav-button.next');
        await click('.nav-button.prev');
        expect(changes).to.deep.equal([1, 2, 1]);
        expect(selectedEntry()).to.equal(1);
    });

    it('should select a version from the timeline', async () => {
        await click('.timeline-entry:nth-child(3)');
        expect(changes).to.deep.equal([2]);
    });

    it('should ignore the wheel and hide navigation in the events view', async () => {
        await act(async () => container.querySelectorAll<HTMLButtonElement>('.view-button')[1].click());
        await wheel(60);
        expect(changes).to.deep.equal([]);
        expect(container.querySelector('.navigation-controls')).to.equal(null);
        expect(container.querySelector('.timeline')).to.equal(null);
    });
});
