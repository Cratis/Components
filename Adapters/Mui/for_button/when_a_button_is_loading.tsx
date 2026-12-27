// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { muiUiLibrary } from '../src/index.js';

const render = (slotId: 'common.button' | 'common.iconButton', props: Readonly<Record<string, unknown>>) => {
    // SAFETY: The fixture props below are paired with the corresponding public slot contract.
    const Component = muiUiLibrary.slots[slotId].render as unknown as ComponentType<Record<string, unknown>>;
    const container = document.createElement('div');
    container.innerHTML = renderToStaticMarkup(createElement(Component, props));
    return container;
};

const part = (container: HTMLElement, name: string) =>
    container.querySelector<HTMLElement>(`[data-cratis-part="${name}"]`);

describe.each([
    ['common.button', { label: 'Save' }],
    ['common.iconButton', { 'aria-label': 'Save' }],
] as const)('when %s is loading', (slotId, naming) => {
    let spinner: HTMLElement;
    let icon: HTMLElement;

    beforeEach(() => {
        const container = render(slotId, { ...naming, icon: 'pi pi-save', loading: true });
        spinner = part(container, 'spinner')!;
        icon = part(container, 'icon')!;
    });

    it('should draw a progress indicator in the spinner part', () => {
        expect(spinner.querySelector('svg')).not.toBeNull();
    });

    it('should hide the indicator from assistive technology', () => {
        expect(spinner.getAttribute('aria-hidden')).toBe('true');
    });

    it('should keep the icon in the layout without showing it', () => {
        expect(icon?.style.visibility).toBe('hidden');
    });

    it('should leave the indicator size open to class rules', () => {
        expect([spinner.style.width, spinner.style.height]).toEqual(['', '']);
    });
});

describe('when a loading button customizes the spinner part', () => {
    let spinner: HTMLElement;

    beforeEach(() => {
        const container = render('common.button', {
            label: 'Save',
            loading: true,
            pt: { spinner: { id: 'sample-spinner', className: 'sample', style: { width: 24 } } },
        });
        spinner = part(container, 'spinner')!;
    });

    it('should apply the attributes to the indicator', () => {
        expect([spinner.id, spinner.classList.contains('sample')]).toEqual(['sample-spinner', true]);
    });

    it('should let the style override the look', () => {
        expect(spinner.style.width).toBe('24px');
    });

    it('should draw the progress indicator on the customized element', () => {
        expect(spinner.querySelector('svg')).not.toBeNull();
    });
});
