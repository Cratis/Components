// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import React, { act, type ComponentType } from 'react';
import { expect } from 'chai';
import { vi } from 'vitest';

vi.mock('@cratis/arc.react/commands', () => ({
    asCommandFormField: (component: ComponentType<Record<string, unknown>>) => component,
}));

import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { CheckboxField } from '../../CommandForm/fields/CheckboxField';
import { ToggleSwitchField } from '../../CommandForm/fields/ToggleSwitchField';
import { RadioButtonField } from '../../CommandForm/fields/RadioButtonField';
import { RadioGroupField } from '../../CommandForm/fields/RadioGroupField';
import { RatingField } from '../../CommandForm/fields/RatingField';
import { SliderField } from '../../CommandForm/fields/SliderField';
import { previewPresentationChanges, registeredComponentFor } from '../../configuration/identity/componentInstances';
import { describeComponentElement } from '../describeComponentElement';
import { mountScreen, unmountScreen, type ScreenInTheDom } from './given/a_screen_in_the_dom';

// The mocked asCommandFormField returns the injected component unchanged in this spec.
const injected = (value: unknown, onChange: () => void, onBlur: () => void) => ({
    value,
    onChange,
    onBlur,
    invalid: true,
    required: false,
    errors: [],
    id: 'example-field',
    'aria-label': 'Example name',
});

interface ChoiceCase {
    component: string;
    Field: ComponentType<Record<string, unknown>>;
    value: unknown;
    extra?: Record<string, unknown>;
    properties: { name: string; type: string; values?: readonly string[] }[];
    original: Record<string, unknown>;
    preview: Record<string, unknown>;
    read: (root: HTMLElement) => Record<string, unknown>;
}

const input = (root: HTMLElement) => root.querySelector('input')!;
const ariaLabel = { name: 'aria-label', type: 'string' };
const label = { name: 'label', type: 'string' };
const labelText = (root: HTMLElement) => root.querySelector('.cratis-choice-field__label')!.textContent;
const labelled = (root: HTMLElement) => ({ label: labelText(root), 'aria-label': input(root).getAttribute('aria-label') });
const labelledCase = { properties: [label, ariaLabel], original: { label: 'Example label', 'aria-label': 'Example name' }, preview: { label: 'Preview label', 'aria-label': 'Preview name' }, read: labelled };

const cases: ChoiceCase[] = [
    { component: 'CheckboxField', Field: CheckboxField as unknown as ComponentType<Record<string, unknown>>, value: true, extra: { label: 'Example label' }, ...labelledCase },
    { component: 'ToggleSwitchField', Field: ToggleSwitchField as unknown as ComponentType<Record<string, unknown>>, value: true, extra: { label: 'Example label' }, ...labelledCase },
    { component: 'RadioButtonField', Field: RadioButtonField as unknown as ComponentType<Record<string, unknown>>, value: 'a', extra: { label: 'Example label', buttonValue: 'a', name: 'choice' }, ...labelledCase },
    {
        component: 'RadioGroupField', Field: RadioGroupField as unknown as ComponentType<Record<string, unknown>>, value: 'a',
        extra: { options: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], optionLabel: 'name', optionValue: 'id', layout: 'vertical' },
        properties: [{ name: 'layout', type: 'enum', values: ['horizontal', 'vertical'] }, ariaLabel],
        original: { layout: 'vertical', 'aria-label': 'Example name' },
        preview: { layout: 'horizontal', 'aria-label': 'Preview name' },
        read: (root) => ({ layout: root.classList.contains('cratis-radio-group--horizontal') ? 'horizontal' : 'vertical', 'aria-label': root.getAttribute('aria-label') }),
    },
    {
        component: 'RatingField', Field: RatingField as unknown as ComponentType<Record<string, unknown>>, value: 2, extra: { stars: 5 },
        properties: [{ name: 'stars', type: 'number' }, ariaLabel],
        original: { stars: 5, 'aria-label': 'Example name' },
        preview: { stars: 3, 'aria-label': 'Preview name' },
        read: (root) => ({ stars: root.querySelectorAll('input').length, 'aria-label': root.getAttribute('aria-label') }),
    },
    {
        component: 'SliderField', Field: SliderField as unknown as ComponentType<Record<string, unknown>>, value: 4, extra: { min: 0, max: 100, step: 1 },
        properties: [{ name: 'min', type: 'number' }, { name: 'max', type: 'number' }, { name: 'step', type: 'number' }, ariaLabel],
        original: { min: 0, max: 100, step: 1, 'aria-label': 'Example name' },
        preview: { min: 2, max: 50, step: 5, 'aria-label': 'Preview name' },
        read: (root) => ({
            min: Number(input(root).getAttribute('min')),
            max: Number(input(root).getAttribute('max')),
            step: Number(input(root).getAttribute('step')),
            'aria-label': input(root).getAttribute('aria-label'),
        }),
    },
];

const boundState = ['value', 'checked', 'onChange', 'onBlur', 'invalid', 'errors', 'required', 'buttonValue', 'name', 'options'];

for (const { component, Field, value, extra, properties, original, preview, read } of cases) {
    describe(`when previewing ${component} presentation`, () => {
        let screen: ScreenInTheDom;
        let root: HTMLElement;
        const onChange = vi.fn();
        const onBlur = vi.fn();
        const changes = () => Object.keys(preview).map((property) => ({ property, from: original[property] as string, to: preview[property] as string }));

        beforeEach(async () => {
            screen = await mountScreen(<CratisComponentsProvider>
                <Field {...injected(value, onChange, onBlur)} {...extra} />
            </CratisComponentsProvider>);
            root = screen.container.querySelector<HTMLElement>(`[data-cratis-component="${component}"]`)!;
        });

        afterEach(async () => {
            onChange.mockClear();
            onBlur.mockClear();
            await unmountScreen(screen);
        });

        it('should list the described presentation properties of the picked field', () => {
            const listed = describeComponentElement(root).presentationProperties
                .map(({ name, type, values }) => ({ name, type, ...(values ? { values } : {}) }));
            expect(listed).to.deep.equal(properties);
            expect(root.dataset.cratisComponentInstance).to.be.a('string').and.not.equal('');
        });

        it('should not describe the command value, handlers or validation state', () => {
            const names = describeComponentElement(root).presentationProperties.map(({ name }) => name);
            expect(names.filter((name) => boundState.includes(name))).to.deep.equal([]);
        });

        it('should change the rendered control while previewing and keep the command value untouched', async () => {
            const registered = registeredComponentFor(root)!.props;
            await act(async () => { previewPresentationChanges(root, changes()); });
            expect(read(root)).to.deep.equal(preview);
            expect(registeredComponentFor(root)!.props).to.equal(registered);
            expect(registeredComponentFor(root)!.props).to.include({ value, invalid: true });
            expect(onChange.mock.calls).to.have.length(0);
        });

        it('should restore the original presentation when the preview ends', async () => {
            let revert!: () => void;
            await act(async () => { revert = previewPresentationChanges(root, changes()); });
            await act(async () => { revert(); revert(); });
            expect(read(root)).to.deep.equal(original);
            expect(registeredComponentFor(root)!.props).to.include({ value });
        });
    });
}
