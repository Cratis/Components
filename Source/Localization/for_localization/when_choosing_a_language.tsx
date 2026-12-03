// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import axe from 'axe-core';
import { expect } from 'chai';
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { userEvent } from 'storybook/test';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { LanguageProvider, LanguageSelector, useLanguage } from '..';

const tags = ['en', 'nb-NO', 'fr', 'ar'] as const;
const variants = ['select', 'segmented'] as const;

const Controlled = ({ variant, onChanged }: { variant: 'select' | 'segmented'; onChanged?: (tag: string) => void }) => {
    const [language, setLanguage] = useState('en');
    return (
        <main>
            <LanguageSelector
                variant={variant}
                value={language}
                options={tags}
                onChange={(tag) => { setLanguage(tag); onChanged?.(tag); }}
            />
        </main>
    );
};

const Probe = () => {
    const { language, options } = useLanguage();
    return <output>{`${language}:${options.map((option) => option.label).join('|')}`}</output>;
};

describe('when choosing a language', () => {
    let container: HTMLDivElement;
    let root: Root;

    const mount = async (element: ReactNode) => {
        await act(async () => root.render(element));
    };
    const changes = (): string[] => [];

    beforeEach(() => {
        // SAFETY: React's test flag is an intentional test-runtime global absent from lib.dom types.
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
    });

    it.each(variants)('should have no automated WCAG A or AA violations in the %s variant', async (variant) => {
        await mount(<Controlled variant={variant} />);
        const result = await axe.run(container, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag22aa'] },
            rules: { 'color-contrast': { enabled: false } },
        });
        expect(result.violations.map((violation) => violation.id)).to.deep.equal([]);
    });

    it.each(variants)('should label each language by its endonym and mark its language and direction in the %s variant', async (variant) => {
        await mount(<Controlled variant={variant} />);
        const labelled = Array.from(container.querySelectorAll('[lang]'));
        const found = labelled.map((element) => [element.getAttribute('lang'), element.getAttribute('dir'), element.textContent]);
        expect(found).to.deep.equal([
            ['en', 'ltr', 'English'],
            ['nb-NO', 'ltr', 'norsk bokmål'],
            ['fr', 'ltr', 'français'],
            ['ar', 'rtl', 'العربية'],
        ]);
    });

    it('should select an option and keep focus on the native select', async () => {
        const chosen = changes();
        await mount(<Controlled variant='select' onChanged={(tag) => chosen.push(tag)} />);
        const select = container.querySelector('select') as HTMLSelectElement;
        await act(async () => select.focus());
        await act(async () => userEvent.selectOptions(select, 'nb-NO'));
        expect(chosen).to.deep.equal(['nb-NO']);
        expect(document.activeElement).to.equal(select);
    });

    it('should select with the arrow keys and keep focus on the radio group', async () => {
        const chosen = changes();
        await mount(<Controlled variant='segmented' onChanged={(tag) => chosen.push(tag)} />);
        const radios = Array.from(container.querySelectorAll<HTMLInputElement>('input[type=radio]'));
        await act(async () => radios[0].focus());
        await act(async () => userEvent.keyboard('{ArrowRight}'));
        expect(chosen).to.deep.equal(['nb-NO']);
        expect(radios.filter((radio) => radio.checked).map((radio) => radio.value)).to.deep.equal(['nb-NO']);
        expect(container.contains(document.activeElement)).to.equal(true);
        expect(document.activeElement).to.equal(radios[1]);
    });

    it('should qualify repeated languages and let an explicit label win', async () => {
        await mount(
            <LanguageProvider
                value='en-GB'
                onChange={() => undefined}
                options={['en-GB', 'en-US', { tag: 'nb-NO', label: 'Bokmål' }]}
            >
                <Probe />
            </LanguageProvider>,
        );
        expect(container.textContent).to.equal('en-GB:English (United Kingdom)|English (United States)|Bokmål');
    });

    it('should report no language and ignore changes without a provider or Arc', async () => {
        await mount(<Probe />);
        expect(container.textContent).to.equal('undefined:');
    });

    it('should ignore unsupported tags', async () => {
        const chosen = changes();
        await mount(
            <LanguageProvider value='en' options={['en']} onChange={(tag) => chosen.push(tag)}>
                <LanguageSelector />
            </LanguageProvider>,
        );
        const select = container.querySelector('select') as HTMLSelectElement;
        expect(select.value).to.equal('en');
        expect(chosen).to.deep.equal([]);
    });
});
