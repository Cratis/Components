// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

/** Describes how an adapter exposes its `common.progress` slot to the shared contract. */
export interface ProgressSlotUnderTest {
    /** Human-readable adapter name used in the spec title. */
    readonly name: string;
    /** The adapter's root class, which the slot merges with the consumer's `className`. */
    readonly rootClass: string;
    /** The slot component, already wrapped in whatever providers the adapter needs. */
    readonly Slot: ComponentType<Record<string, unknown>>;
}

const render = ({ Slot }: ProgressSlotUnderTest, props: Readonly<Record<string, unknown>>) => {
    const container = document.createElement('div');
    container.innerHTML = renderToStaticMarkup(createElement(Slot, props));
    return container;
};

const progressBarOf = (container: HTMLElement) => {
    const bars = container.querySelectorAll('[role="progressbar"]');
    expect(bars).toHaveLength(1);
    return bars[0];
};

const rootOf = (container: HTMLElement) => container.querySelector('[data-cratis-part="root"]');

/**
 * Runs the behaviour every adapter's progress slot promises: value, bounds, indeterminate state
 * and accessible name. Asserts on roles, ARIA attributes and our own `data-*` state only, never on
 * the third-party library's class names or markup structure.
 */
export const describeProgressSlotContract = (underTest: ProgressSlotUnderTest) => {
    describe(`when rendering the ${underTest.name} progress slot`, () => {
        it.each([
            ['no value', {}, '0'],
            ['a value in range', { value: 50 }, '50'],
            ['a complete value', { value: 100 }, '100'],
            ['a value below the range', { value: -10 }, '0'],
            ['a value above the range', { value: 150 }, '100'],
        ])('should expose %s as a bounded determinate value', (_, props, expected) => {
            const container = render(underTest, props);
            const bar = progressBarOf(container);
            expect(bar.getAttribute('aria-valuemin')).toBe('0');
            expect(bar.getAttribute('aria-valuemax')).toBe('100');
            expect(bar.getAttribute('aria-valuenow')).toBe(expected);
            expect(rootOf(container)?.getAttribute('data-mode')).toBe('determinate');
            expect(container.textContent).toContain(`${expected}%`);
        });

        it.each([
            ['an incomplete value', { value: 10 }, 'true'],
            ['a complete value', { value: 100 }, null],
            ['a value above the range', { value: 150 }, null],
        ])('should report busy state for %s', (_, props, expected) => {
            expect(rootOf(render(underTest, props))?.getAttribute('data-busy')).toBe(expected);
        });

        it('should not show the percentage when the value is hidden', () => {
            const container = render(underTest, { value: 40, showValue: false });
            expect(progressBarOf(container).getAttribute('aria-valuenow')).toBe('40');
            expect(container.textContent).not.toContain('%');
        });

        it('should not claim a value or bounds when indeterminate', () => {
            const container = render(underTest, { mode: 'indeterminate', value: 40 });
            const bar = progressBarOf(container);
            expect(bar.hasAttribute('aria-valuemin')).toBe(false);
            expect(bar.hasAttribute('aria-valuenow')).toBe(false);
            expect(bar.hasAttribute('aria-valuemax')).toBe(false);
            expect(container.textContent).not.toContain('%');
            const root = rootOf(container);
            expect(root?.getAttribute('data-mode')).toBe('indeterminate');
            expect(root?.getAttribute('data-loading')).toBe('true');
            expect(root?.getAttribute('data-busy')).toBe('true');
        });

        it('should not flag a determinate progress as loading', () => {
            expect(rootOf(render(underTest, { value: 10 }))?.hasAttribute('data-loading')).toBe(false);
        });

        it('should name the progress bar "Progress" by default', () => {
            const bar = progressBarOf(render(underTest, { value: 10 }));
            expect(bar.getAttribute('aria-label')).toBe('Progress');
            expect(bar.hasAttribute('aria-labelledby')).toBe(false);
        });

        it('should use the consumer label as the accessible name', () => {
            const bar = progressBarOf(render(underTest, { value: 10, 'aria-label': 'Upload' }));
            expect(bar.getAttribute('aria-label')).toBe('Upload');
        });

        it('should prefer aria-labelledby over aria-label', () => {
            const bar = progressBarOf(render(underTest, { value: 10, 'aria-label': 'Ignored', 'aria-labelledby': 'heading' }));
            expect(bar.getAttribute('aria-labelledby')).toBe('heading');
            expect(bar.hasAttribute('aria-label')).toBe(false);
        });

        it('should merge the consumer class name onto the root', () => {
            const root = rootOf(render(underTest, { value: 10, className: 'consumer' }));
            expect(root?.classList.contains('consumer')).toBe(true);
            expect(root?.classList.contains(underTest.rootClass)).toBe(true);
        });
    });
};
