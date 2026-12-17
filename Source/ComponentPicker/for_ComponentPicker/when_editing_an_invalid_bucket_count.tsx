// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { RangeHistogramFilter } from '../../Filter/RangeHistogramFilter';
import { describeComponentElement } from '../describeComponentElement';
import { PresentationPropertyEditor } from '../PresentationPropertyEditor';
import { mountScreen, unmountScreen, type ScreenInTheDom } from './given/a_screen_in_the_dom';

const bars = () => document.querySelectorAll('.pv-histogram-bar').length;

describe('when editing an invalid bucket count', () => {
    let screen: ScreenInTheDom;
    let editorHost: HTMLDivElement;
    let editorRoot: Root;

    beforeEach(async () => {
        screen = await mountScreen(
            <RangeHistogramFilter values={[1, 2, 3, 4]} min={0} max={10} selectedRange={null} onChange={() => undefined} />,
        );
        editorHost = document.createElement('div');
        document.body.appendChild(editorHost);
        editorRoot = createRoot(editorHost);
        await act(async () => {
            editorRoot.render(
                <PresentationPropertyEditor
                    picked={describeComponentElement(document.querySelector('[data-cratis-component="RangeHistogramFilter"]')!)}
                    preview
                    onChange={() => undefined}
                />,
            );
        });
    });

    afterEach(async () => {
        await act(async () => editorRoot.unmount());
        editorHost.remove();
        await unmountScreen(screen);
    });

    const enter = async (value: string) => {
        const input = Array.from(document.querySelectorAll('label'))
            .find((candidate) => candidate.textContent === 'Buckets')!.control as HTMLInputElement;
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });
    };

    for (const [entered, expectedBars] of [['-3', 1], ['2.5', 2], ['0', 1]] as const) {
        it(`should keep the filter usable when ${entered} is entered`, async () => {
            await enter(entered);
            bars().should.equal(expectedBars);
        });
    }
});
