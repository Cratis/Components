// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import React, { act, type ComponentType, type ReactNode } from 'react';
import { expect } from 'chai';
import { vi } from 'vitest';

vi.mock('@cratis/arc.react/commands', () => ({
    asCommandFormField: (component: ComponentType<Record<string, unknown>>) => component,
}));

import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { TagGroup } from '../../Common/TagGroup';
import { ChipsField } from '../../CommandForm/fields/ChipsField';
import { ColorPickerField } from '../../CommandForm/fields/ColorPickerField';
import { DropdownField } from '../../CommandForm/fields/DropdownField';
import { MultiSelectField } from '../../CommandForm/fields/MultiSelectField';
import { Dropdown } from '../../Dropdown/Dropdown';
import { IconPicker } from '../../IconPicker/IconPicker';
import { MarkdownEditor } from '../../MarkdownEditor/MarkdownEditor';
import { twoLibraryCatalog } from '../../IconPicker/for_IconPicker/given/a_synthetic_catalog';
import { previewPresentationChanges, registeredComponentFor } from '../../configuration/identity/componentInstances';
import { describeComponentElement } from '../describeComponentElement';
import { mountScreen, unmountScreen, type ScreenInTheDom } from './given/a_screen_in_the_dom';

type Property = { name: string; type: string; values?: readonly string[] };

interface SelectionCase {
    name: string;
    component: string;
    render: (onChange: () => void) => ReactNode;
    properties: Property[];
    original: Record<string, unknown>;
    preview: Record<string, unknown>;
    read: (root: HTMLElement) => Record<string, unknown>;
    /** Bound props that must survive a preview untouched. */
    bound: Record<string, unknown>;
}

// The mocked asCommandFormField returns the injected component unchanged in this spec.
const injected = (value: unknown, onChange: () => void) => ({
    value,
    onChange,
    onBlur: () => undefined,
    invalid: true,
    required: false,
    errors: [],
    id: 'example-field',
});

const ariaLabel: Property = { name: 'aria-label', type: 'string' };
const string = (name: string): Property => ({ name, type: 'string' });
const boolean = (name: string): Property => ({ name, type: 'boolean' });
const number = (name: string): Property => ({ name, type: 'number' });
const dropdownProperties = [string('placeholder'), string('filterPlaceholder'), boolean('filter'), boolean('showClear'), boolean('disabled')];
const options = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
const optionProps = { options, optionLabel: 'name', optionValue: 'id' };
const part = (root: HTMLElement, name: string) => root.querySelector<HTMLElement>(`[data-cratis-part="${name}"]`);
const field = (Field: unknown) => Field as ComponentType<Record<string, unknown>>;
const Select = field(DropdownField);
const Multi = field(MultiSelectField);

const cases: SelectionCase[] = [
    {
        name: 'a ColorPickerField', component: 'ColorPickerField',
        render: (onChange) => React.createElement(field(ColorPickerField), { ...injected('', onChange), 'aria-label': 'Example name', defaultColor: '000000' }),
        properties: [boolean('inline'), string('defaultColor'), ariaLabel],
        original: { inline: false, defaultColor: '000000', 'aria-label': 'Example name' },
        preview: { inline: true, defaultColor: 'ff0000', 'aria-label': 'Preview name' },
        read: (root) => ({ inline: root.hasAttribute('data-inline'), defaultColor: part(root, 'value')!.textContent!.replace('#', ''), 'aria-label': part(root, 'input')!.getAttribute('aria-label') }),
        bound: { value: '', invalid: true },
    },
    {
        name: 'a ChipsField', component: 'ChipsField',
        render: (onChange) => React.createElement(field(ChipsField), { ...injected(['a'], onChange), 'aria-label': 'Example name', placeholder: 'Example hint' }),
        properties: [string('placeholder'), number('max'), string('separator'), boolean('addOnBlur'), boolean('allowDuplicate'), ariaLabel],
        original: { placeholder: 'Example hint', 'aria-label': 'Example name' },
        preview: { placeholder: 'Preview hint', 'aria-label': 'Preview name' },
        read: (root) => ({ placeholder: part(root, 'input')!.getAttribute('placeholder'), 'aria-label': part(root, 'input')!.getAttribute('aria-label') }),
        bound: { value: ['a'], invalid: true },
    },
    {
        name: 'a TagGroup', component: 'TagGroup',
        render: (onChange) => <TagGroup value={['a']} onChange={onChange} placeholder='Example hint' />,
        properties: [boolean('editable'), boolean('allowDuplicates'), string('placeholder')],
        original: { placeholder: 'Example hint' },
        preview: { placeholder: 'Preview hint' },
        read: (root) => ({ placeholder: part(root, 'input')!.getAttribute('placeholder') }),
        bound: { value: ['a'] },
    },
    {
        name: 'a read-only TagGroup', component: 'TagGroup',
        render: (onChange) => <TagGroup value={['a']} onChange={onChange} editable={false} />,
        properties: [boolean('editable'), boolean('allowDuplicates'), string('placeholder')],
        original: { editable: false },
        preview: { editable: true },
        read: (root) => ({ editable: part(root, 'input') !== null }),
        bound: { value: ['a'] },
    },
    {
        name: 'a MarkdownEditor', component: 'MarkdownEditor',
        render: (onChange) => <MarkdownEditor value='Example text' onChange={onChange} invalid placeholder='Example hint' />,
        properties: [string('placeholder'), boolean('disabled'), boolean('readOnly')],
        original: { placeholder: 'Example hint', disabled: false, readOnly: false },
        preview: { placeholder: 'Preview hint', disabled: true, readOnly: true },
        read: (root) => ({
            placeholder: root.querySelector('textarea')!.getAttribute('placeholder'),
            disabled: root.hasAttribute('data-disabled'),
            readOnly: root.hasAttribute('data-readonly'),
        }),
        bound: { value: 'Example text', invalid: true },
    },
    {
        name: 'an IconPicker', component: 'IconPicker',
        render: (onChange) => <IconPicker catalog={twoLibraryCatalog()} value={{ library: 'example-glyphs', key: 'home' }} onChange={onChange} invalid />,
        properties: [boolean('readOnly')],
        original: { readOnly: false },
        preview: { readOnly: true },
        read: (root) => ({ readOnly: root.hasAttribute('data-readonly') }),
        bound: { value: { library: 'example-glyphs', key: 'home' }, invalid: true },
    },
    {
        name: 'a Dropdown', component: 'Dropdown',
        render: (onChange) => <Dropdown {...optionProps} onChange={onChange} invalid placeholder='Example hint' />,
        properties: dropdownProperties,
        original: { placeholder: 'Example hint', disabled: false },
        preview: { placeholder: 'Preview hint', disabled: true },
        read: (root) => ({ placeholder: part(root, 'value')!.textContent, disabled: root.hasAttribute('data-disabled') }),
        bound: { invalid: true, ...optionProps },
    },
    {
        name: 'a DropdownField', component: 'Dropdown',
        render: (onChange) => <Select {...injected(undefined, onChange)} {...optionProps} placeholder='Example hint' />,
        properties: dropdownProperties,
        original: { placeholder: 'Example hint', disabled: false },
        preview: { placeholder: 'Preview hint', disabled: true },
        read: (root) => ({ placeholder: part(root, 'value')!.textContent, disabled: root.hasAttribute('data-disabled') }),
        bound: { invalid: true, ...optionProps },
    },
    {
        name: 'a MultiSelectField', component: 'Dropdown',
        render: (onChange) => <Multi {...injected(['a'], onChange)} {...optionProps} />,
        properties: dropdownProperties,
        original: { disabled: false },
        preview: { disabled: true },
        read: (root) => ({ disabled: root.hasAttribute('data-disabled') }),
        bound: { invalid: true, multiple: true, value: ['a'], ...optionProps },
    },
];

for (const { name, component, render, properties, original, preview, read, bound } of cases) {
    describe(`when previewing ${name} presentation`, () => {
        let screen: ScreenInTheDom;
        let root: HTMLElement;
        const onChange = vi.fn();
        const changes = () => Object.keys(preview).map((property) => ({ property, from: original[property] as string, to: preview[property] as string }));

        beforeEach(async () => {
            screen = await mountScreen(<CratisComponentsProvider>{render(onChange)}</CratisComponentsProvider>);
            root = screen.container.querySelector<HTMLElement>(`[data-cratis-component="${component}"]`)!;
        });

        afterEach(async () => {
            onChange.mockClear();
            await unmountScreen(screen);
        });

        it('should list the described presentation properties of the picked control', () => {
            const listed = describeComponentElement(root).presentationProperties
                .map(({ name: property, type, values }) => ({ name: property, type, ...(values ? { values } : {}) }));
            expect(listed).to.deep.equal(properties);
            expect(root.dataset.cratisComponentInstance).to.be.a('string').and.not.equal('');
        });

        it('should not describe the value, options, handlers or validation state', () => {
            const names = describeComponentElement(root).presentationProperties.map(({ name: property }) => property);
            expect(names.filter((property) => ['value', 'options', 'optionLabel', 'optionValue', 'multiple', 'onChange', 'onBlur', 'invalid', 'errors'].includes(property))).to.deep.equal([]);
        });

        it('should change the rendered control while previewing and keep the bound props untouched', async () => {
            const registered = registeredComponentFor(root)!.props;
            await act(async () => { previewPresentationChanges(root, changes()); });
            expect(read(root)).to.deep.include(preview);
            expect(registeredComponentFor(root)!.props).to.equal(registered);
            expect(registeredComponentFor(root)!.props).to.deep.include(bound);
            expect(onChange.mock.calls).to.have.length(0);
        });

        it('should restore the original presentation when the preview ends', async () => {
            let revert!: () => void;
            await act(async () => { revert = previewPresentationChanges(root, changes()); });
            await act(async () => { revert(); revert(); });
            expect(read(root)).to.deep.include(original);
        });
    });
}
