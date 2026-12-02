// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { ReadModelView } from '../ReadModelView';
import { defaultTimeMachineLabels } from '../TimeMachineLabels';
import type { Version } from '../types';

const versionAt = (index: number): Version => ({
    id: `version-${index}`,
    timestamp: new Date('2024-01-02T13:45:00Z'),
    label: `Version ${index}`,
    content: <div>State {index}</div>,
    events: [
        {
            sequenceNumber: index,
            type: `SampleChanged${index}`,
            occurred: new Date('2024-01-02T13:45:00Z'),
            content: { name: `Sample ${index}` },
        },
    ],
});

const versions = Array.from({ length: 12 }, (_, index) => versionAt(index));

let container: HTMLDivElement;
let root: Root;
let selections: number[];
let hovering: boolean[];

const render = async (selectedIndex: number, hoveredIndex: number | null) => {
    await act(async () => {
        root.render(
            <ReadModelView
                versions={versions}
                selectedIndex={selectedIndex}
                hoveredIndex={hoveredIndex}
                onVersionSelect={(index) => selections.push(index)}
                onHoveringCardChange={(isHovering) => hovering.push(isHovering)}
            />,
        );
    });
};

const windows = () => Array.from(container.querySelectorAll<HTMLElement>('.version-window'));
const windowFor = (label: string) => windows().find((window) => window.querySelector('.window-title')?.textContent === label)!;
const flipButtons = (window: HTMLElement) => Array.from(window.querySelectorAll<HTMLButtonElement>('.window-flip-button'));
const eventNames = (window: HTMLElement) =>
    Array.from(window.querySelectorAll('.snapshot-event-name')).map((name) => name.textContent);

beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    selections = [];
    hovering = [];
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

describe('when rendering read-model version windows', () => {
    beforeEach(async () => {
        await render(1, null);
    });

    it('should render only the shown version and the nine behind it', () => {
        windows().map((window) => window.querySelector('.window-title')!.textContent)
            .should.deep.equal(Array.from({ length: 10 }, (_, index) => `Version ${index + 1}`));
    });

    it('should mark the shown version as active and selected', () => {
        const shown = windowFor('Version 1');
        shown.classList.contains('active').should.equal(true);
        shown.getAttribute('data-selected')!.should.equal('true');
        windowFor('Version 2').classList.contains('active').should.equal(false);
        windowFor('Version 2').hasAttribute('data-selected').should.equal(false);
    });

    it('should place each window by its depth behind the shown version', () => {
        const style = windowFor('Version 3').style;
        style.getPropertyValue('--depth').should.equal('2');
        style.getPropertyValue('--z-offset').should.equal('-300');
        style.getPropertyValue('--scale').should.equal('0.9');
        style.getPropertyValue('--opacity').should.equal('0.76');
    });

    it('should list related events only for the shown version', () => {
        eventNames(windowFor('Version 1')).should.deep.equal(['SampleChanged1']);
        eventNames(windowFor('Version 2')).should.deep.equal([]);
    });

    it('should show the version content and the labelled regions', () => {
        const shown = windowFor('Version 1');
        const regions = Array.from(shown.querySelectorAll('[role="group"]')).map((region) => region.getAttribute('aria-label'));
        regions.should.deep.equal([defaultTimeMachineLabels.readModelSnapshotRegion, defaultTimeMachineLabels.relatedEventsRegion]);
        shown.textContent!.should.contain('State 1');
        flipButtons(shown).map((button) => button.getAttribute('aria-label'))
            .should.deep.equal([defaultTimeMachineLabels.showRelatedEvents, defaultTimeMachineLabels.showReadModelSnapshot]);
    });

    it('should start every window unflipped', () => {
        const shown = windowFor('Version 1');
        shown.classList.contains('flipped').should.equal(false);
        flipButtons(shown).map((button) => button.getAttribute('aria-pressed')).should.deep.equal(['false', 'false']);
        flipButtons(shown).every((button) => !button.hasAttribute('data-pressed')).should.equal(true);
    });
});

describe('when previewing a hovered version', () => {
    beforeEach(async () => {
        await render(1, 3);
    });

    it('should show the hovered version in front while keeping the selection', () => {
        windows()[0].querySelector('.window-title')!.textContent!.should.equal('Version 3');
        windowFor('Version 3').classList.contains('active').should.equal(true);
        windowFor('Version 3').hasAttribute('data-selected').should.equal(false);
        (windowFor('Version 1') === undefined).should.equal(true);
    });

    it('should list related events for the hovered version', () => {
        eventNames(windowFor('Version 3')).should.deep.equal(['SampleChanged3']);
    });
});

describe('when interacting with a version window', () => {
    beforeEach(async () => {
        await render(1, null);
    });

    it('should select the clicked version', async () => {
        await act(async () => windowFor('Version 4').click());
        selections.should.deep.equal([4]);
    });

    it('should report hovering on enter and leave', async () => {
        const target = windowFor('Version 2');
        await act(async () => {
            target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body }));
        });
        await act(async () => {
            target.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
        });
        hovering.should.deep.equal([true, false]);
    });

    describe('and flipping it', () => {
        beforeEach(async () => {
            await act(async () => flipButtons(windowFor('Version 2'))[0].click());
        });

        it('should flip only that window without selecting it', () => {
            windowFor('Version 2').classList.contains('flipped').should.equal(true);
            windowFor('Version 1').classList.contains('flipped').should.equal(false);
            selections.should.deep.equal([]);
        });

        it('should press both flip buttons of that window', () => {
            flipButtons(windowFor('Version 2')).map((button) => button.getAttribute('aria-pressed')).should.deep.equal(['true', 'true']);
            flipButtons(windowFor('Version 2')).map((button) => button.getAttribute('data-pressed')).should.deep.equal(['true', 'true']);
        });

        it('should flip back from the other face', async () => {
            await act(async () => flipButtons(windowFor('Version 2'))[1].click());
            windowFor('Version 2').classList.contains('flipped').should.equal(false);
            flipButtons(windowFor('Version 2')).map((button) => button.getAttribute('aria-pressed')).should.deep.equal(['false', 'false']);
        });
    });
});
