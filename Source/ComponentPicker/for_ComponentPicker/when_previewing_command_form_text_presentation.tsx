// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import React, { act, type AllHTMLAttributes, type ComponentType } from 'react';
import { expect } from 'chai';
import { vi } from 'vitest';

vi.mock('@cratis/arc.react/commands', () => ({
    asCommandFormField: (component: ComponentType<Record<string, unknown>>) => component,
}));

import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { InputTextField } from '../../CommandForm/fields/InputTextField';
import { TextAreaField } from '../../CommandForm/fields/TextAreaField';
import { NumberField } from '../../CommandForm/fields/NumberField';
import { PasswordField } from '../../CommandForm/fields/PasswordField';
import { previewPresentationChanges, registeredComponentFor } from '../../configuration/identity/componentInstances';
import { describeComponentElement } from '../describeComponentElement';
import { createTestLibrary } from '../../renderer/for_resolution/testLibrary';
import { mountScreen, unmountScreen, type ScreenInTheDom } from './given/a_screen_in_the_dom';

// The mocked asCommandFormField returns the injected component unchanged in this spec.
const injected = (onChange: () => void, onBlur: () => void) => ({
    value: 'Example value',
    onChange,
    onBlur,
    invalid: true,
    required: false,
    errors: [],
    id: 'example-field',
    'aria-label': 'Example name',
    placeholder: 'Example placeholder',
});

const nativeAttributes = ({ id, value, placeholder, rows, cols, min, max, step, type, 'aria-label': ariaLabel, ...rest }: Record<string, unknown>) => ({
    id, value, placeholder, rows, cols, min, max, step, type, 'aria-label': ariaLabel,
    'data-cratis-component': rest['data-cratis-component'],
    'data-cratis-component-instance': rest['data-cratis-component-instance'],
    'data-cratis-component-id': rest['data-cratis-component-id'],
}) as unknown as AllHTMLAttributes<HTMLElement>;

const AdapterInput = (props: Record<string, unknown>) => <input {...nativeAttributes(props)} readOnly data-adapter='field' />;
const AdapterTextArea = (props: Record<string, unknown>) => <textarea {...nativeAttributes(props)} readOnly data-adapter='field' />;
const AdapterNumber = (props: Record<string, unknown>) => <input {...nativeAttributes(props)} type='number' readOnly data-adapter='field' />;

const library = createTestLibrary('example-command-form-text', {
    'common.textInput': { mode: 'presentation', fidelity: 'native', render: AdapterInput },
    'common.textArea': { mode: 'presentation', fidelity: 'native', render: AdapterTextArea },
    'common.numberInput': { mode: 'atomic', fidelity: 'native', render: AdapterNumber },
} as never);

interface FieldCase {
    component: string;
    Field: ComponentType<Record<string, unknown>>;
    extra?: Record<string, unknown>;
    adapter: boolean;
    properties: { name: string; type: string; values?: readonly string[] }[];
    original: Record<string, unknown>;
    preview: Record<string, unknown>;
    read: (root: HTMLElement) => Record<string, unknown>;
}

const control = (root: HTMLElement) => (root.matches('input,textarea') ? root : root.querySelector('input,textarea'))! as HTMLInputElement;
const common = [
    { name: 'placeholder', type: 'string' },
    { name: 'aria-label', type: 'string' },
];

const cases: FieldCase[] = [
    ...[false, true].flatMap((adapter): FieldCase[] => [
        {
            component: 'InputTextField', Field: InputTextField as unknown as ComponentType<Record<string, unknown>>, adapter,
            properties: [common[0], { name: 'type', type: 'enum', values: ['text', 'email', 'password', 'search', 'tel', 'url'] }, common[1]],
            original: { placeholder: 'Example placeholder', 'aria-label': 'Example name' },
            preview: { placeholder: 'Preview placeholder', 'aria-label': 'Preview name' },
            read: (root) => ({ placeholder: control(root).getAttribute('placeholder'), 'aria-label': control(root).getAttribute('aria-label') }),
        },
        {
            component: 'TextAreaField', Field: TextAreaField as unknown as ComponentType<Record<string, unknown>>, adapter,
            properties: [common[0], { name: 'rows', type: 'number' }, { name: 'cols', type: 'number' }, common[1]],
            original: { placeholder: 'Example placeholder', 'aria-label': 'Example name', rows: 5 },
            preview: { placeholder: 'Preview placeholder', 'aria-label': 'Preview name', rows: 9 },
            read: (root) => ({ placeholder: control(root).getAttribute('placeholder'), 'aria-label': control(root).getAttribute('aria-label'), rows: Number(control(root).getAttribute('rows')) }),
        },
        {
            component: 'NumberField', Field: NumberField as unknown as ComponentType<Record<string, unknown>>, adapter, extra: { value: 4, min: 1 },
            properties: [common[0], { name: 'min', type: 'number' }, { name: 'max', type: 'number' }, { name: 'step', type: 'number' }, common[1]],
            original: { placeholder: 'Example placeholder', 'aria-label': 'Example name', min: 1 },
            preview: { placeholder: 'Preview placeholder', 'aria-label': 'Preview name', min: 0 },
            read: (root) => ({ placeholder: control(root).getAttribute('placeholder'), 'aria-label': control(root).getAttribute('aria-label'), min: Number(control(root).getAttribute('min')) }),
        },
    ]),
    {
        component: 'PasswordField', Field: PasswordField as unknown as ComponentType<Record<string, unknown>>, adapter: false, extra: { showLabel: 'Reveal' },
        properties: [common[0], { name: 'showLabel', type: 'string' }, { name: 'hideLabel', type: 'string' }, common[1]],
        original: { placeholder: 'Example placeholder', 'aria-label': 'Example name', showLabel: 'Reveal' },
        preview: { placeholder: 'Preview placeholder', 'aria-label': 'Preview name', showLabel: 'Show it' },
        read: (root) => ({ placeholder: control(root).getAttribute('placeholder'), 'aria-label': control(root).getAttribute('aria-label'), showLabel: root.querySelector('button')!.getAttribute('aria-label') }),
    },
];

const boundState = ['value', 'onChange', 'onBlur', 'invalid', 'errors', 'required'];

for (const { component, Field, adapter, extra, properties, original, preview, read } of cases) {
    describe(`when previewing ${component} presentation through ${adapter ? 'an adapter' : 'Core'}`, () => {
        let screen: ScreenInTheDom;
        let root: HTMLElement;
        const onChange = vi.fn();
        const onBlur = vi.fn();

        beforeEach(async () => {
            screen = await mountScreen(<CratisComponentsProvider library={adapter ? library : undefined}>
                <Field {...injected(onChange, onBlur)} {...extra} />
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
            if (adapter) expect(control(root).dataset.adapter).to.equal('field');
        });

        it('should not describe the command value, handlers or validation state', () => {
            const names = describeComponentElement(root).presentationProperties.map(({ name }) => name);
            expect(names.filter((name) => boundState.includes(name))).to.deep.equal([]);
        });

        it('should change the rendered control while previewing and keep the command value untouched', async () => {
            const changes = Object.keys(preview).map((property) => ({ property, from: original[property] as string, to: preview[property] as string }));
            const registered = registeredComponentFor(root)!.props;
            const before = control(root).value;
            await act(async () => { previewPresentationChanges(root, changes); });
            expect(read(root)).to.deep.equal(preview);
            expect(control(root).value).to.equal(before);
            expect(registeredComponentFor(root)!.props).to.equal(registered);
            expect(registeredComponentFor(root)!.props).to.include({ value: registered.value, invalid: true });
            expect(onChange.mock.calls).to.have.length(0);
        });

        it('should restore the original presentation when the preview ends', async () => {
            const changes = Object.keys(preview).map((property) => ({ property, from: original[property] as string, to: preview[property] as string }));
            let revert!: () => void;
            await act(async () => { revert = previewPresentationChanges(root, changes); });
            await act(async () => { revert(); revert(); });
            expect(read(root)).to.deep.equal(original);
            expect(control(root).value).to.equal(String(extra?.value ?? 'Example value'));
        });
    });
}
