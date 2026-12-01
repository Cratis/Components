// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import { RangeHistogramFilter, type RangeHistogramFilterProps } from '../../components/RangeHistogramFilter';

export type RangeHistogramFilterInput = Omit<RangeHistogramFilterProps, 'onChange'>;

/** Mounts the PivotViewer {@link RangeHistogramFilter} and drives its bars, handles and document drag events. */
export class a_range_histogram_filter {
    onChange = vi.fn();
    readonly host = document.createElement('div');
    private readonly root: Root = createRoot(this.host);

    constructor() {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        document.body.append(this.host);
    }

    render(props: RangeHistogramFilterInput) {
        act(() => this.root.render(<RangeHistogramFilter {...props} onChange={this.onChange} />));
    }

    get bars() {
        return [...this.host.querySelectorAll<HTMLButtonElement>('.pv-histogram-bar')];
    }

    get labels() {
        return [...this.host.querySelectorAll<HTMLSpanElement>('.pv-range-value')].map((label) => label.textContent);
    }

    get clearButton() {
        return this.host.querySelector<HTMLButtonElement>('.pv-range-clear');
    }

    element(selector: string) {
        const element = this.host.querySelector<HTMLElement>(selector);
        if (!element) throw new Error(`Expected '${selector}' to be rendered.`);
        return element;
    }

    widthIs(width: number) {
        this.element('.pv-range-histogram').getBoundingClientRect = () => ({ width } as DOMRect);
    }

    press(selector: string, clientX: number) {
        act(() => {
            this.element(selector).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX }));
        });
    }

    moveTo(clientX: number) {
        act(() => {
            document.dispatchEvent(new MouseEvent('mousemove', { clientX }));
        });
    }

    release() {
        act(() => {
            document.dispatchEvent(new MouseEvent('mouseup'));
        });
    }

    get emittedRanges() {
        return this.onChange.mock.calls.map((call) => call[0] as [number, number] | null);
    }

    unmount() {
        act(() => this.root.unmount());
        this.host.remove();
    }
}
