// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import React, { act, useRef, type ReactNode } from 'react';
import { expect } from 'chai';
import { vi } from 'vitest';
import { StepperPanel } from '../../CommandDialog/StepperPanel';
import { CommandStepperContent } from '../../CommandDialog/CommandStepperContent';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { CheckboxListFilter } from '../../Filter/CheckboxListFilter';
import { FilterPanel } from '../../Filter/FilterPanel';
import { RangeHistogramFilter } from '../../Filter/RangeHistogramFilter';
import { SchemaEditor } from '../../SchemaEditor/SchemaEditor';
import { previewPresentationChanges, registeredComponentFor } from '../../configuration/identity/componentInstances';
import { describeComponentElement } from '../describeComponentElement';
import { mountScreen, unmountScreen, type ScreenInTheDom } from './given/a_screen_in_the_dom';

type Property = { name: string; type: string; values?: readonly string[] };

interface FilterStepperCase {
    name: string;
    component: string;
    render: (onActivate: () => void) => ReactNode;
    properties: Property[];
    original: Record<string, unknown>;
    preview: Record<string, unknown>;
    /** The preview applied through the picker. */
    changes: { property: string; from: string | number | boolean; to: string | number | boolean }[];
    read: (root: HTMLElement) => Record<string, unknown>;
    /** Props that are data or behavior and must survive a preview untouched. */
    bound: Record<string, unknown>;
    /** Names that must never be listed. */
    excluded: string[];
}

const string = (name: string): Property => ({ name, type: 'string' });
const boolean = (name: string): Property => ({ name, type: 'boolean' });
const number = (name: string): Property => ({ name, type: 'number' });
const options = (name: string, values: string[]): Property => ({ name, type: 'enum', values });
const searchInput = (root: HTMLElement) => root.querySelector<HTMLInputElement>('input[type="search"], input[placeholder]')!;

const filterOptions = [{ key: 'one', value: 'one', label: 'One' }, { key: 'two', value: 'two', label: 'Two' }];
const selected = new Set(['one']);
const filters: [] = [];
const filterValues = {};
const rangeValues = {};
const histogramValues = [1, 2, 3, 4];
const schema = { type: 'object', properties: { name: { type: 'string' } } };

const FilterPanelHost = ({ onClose }: { onClose: () => void }) => {
    const anchorRef = useRef<HTMLButtonElement>(null);
    return (
        <>
            <button ref={anchorRef} type='button'>Anchor</button>
            <FilterPanel
                isOpen
                filters={filters}
                filterValues={filterValues}
                rangeValues={rangeValues}
                search=''
                searchPlaceholder='Example search'
                aria-label='Example filters'
                anchorRef={anchorRef}
                onClose={onClose}
                onSearchChange={() => undefined}
                onFilterToggle={() => undefined}
                onFilterClear={() => undefined}
                onRangeChange={() => undefined}
                onExpandedFilterChange={() => undefined}
            />
        </>
    );
};

const cases: FilterStepperCase[] = [
    {
        name: 'a FilterPanel', component: 'FilterPanel',
        render: (onActivate) => <FilterPanelHost onClose={onActivate} />,
        properties: [string('searchPlaceholder'), string('aria-label'), string('searchAriaLabel'), string('clearFilterAriaLabel'), string('clearRangeAriaLabel')],
        original: { 'aria-label': 'Example filters', searchPlaceholder: 'Example search' },
        preview: { 'aria-label': 'Preview filters', searchPlaceholder: 'Preview search' },
        changes: [{ property: 'aria-label', from: 'Example filters', to: 'Preview filters' }, { property: 'searchPlaceholder', from: 'Example search', to: 'Preview search' }],
        read: (root) => ({ 'aria-label': root.getAttribute('aria-label'), searchPlaceholder: searchInput(root).placeholder }),
        bound: { isOpen: true, filters, filterValues, rangeValues },
        excluded: ['isOpen', 'filters', 'filterValues', 'rangeValues', 'customValues', 'search', 'expandedFilterKey', 'anchorRef', 'onClose', 'children'],
    },
    {
        name: 'a CheckboxListFilter', component: 'CheckboxListFilter',
        render: (onActivate) => (
            <CheckboxListFilter options={filterOptions} selected={selected} searchable searchPlaceholder='Example search' onToggle={onActivate} />
        ),
        properties: [
            boolean('multi'), boolean('searchable'), string('searchPlaceholder'), string('searchAriaLabel'),
            boolean('autoFocusSearch'), string('emptyMessage'), string('noMatchesMessage'),
        ],
        original: { multi: false, searchPlaceholder: 'Example search' },
        preview: { multi: true, searchPlaceholder: 'Preview search' },
        changes: [{ property: 'multi', from: false, to: true }, { property: 'searchPlaceholder', from: 'Example search', to: 'Preview search' }],
        read: (root) => ({
            multi: root.querySelector('input[type="checkbox"]') !== null,
            searchPlaceholder: searchInput(root).placeholder,
        }),
        bound: { options: filterOptions, selected },
        excluded: ['options', 'selected', 'onToggle', 'name'],
    },
    {
        name: 'a RangeHistogramFilter', component: 'RangeHistogramFilter',
        render: () => <RangeHistogramFilter values={histogramValues} min={0} max={10} selectedRange={null} minimumAriaLabel='Example minimum' onChange={() => undefined} />,
        properties: [number('buckets'), string('itemsLabel'), string('minimumAriaLabel'), string('maximumAriaLabel')],
        original: { minimumAriaLabel: 'Example minimum', bars: 20 },
        preview: { minimumAriaLabel: 'Preview minimum', bars: 5 },
        changes: [{ property: 'minimumAriaLabel', from: 'Example minimum', to: 'Preview minimum' }, { property: 'buckets', from: 20, to: 5 }],
        read: (root) => ({
            minimumAriaLabel: root.querySelectorAll('[role="slider"]')[0]?.getAttribute('aria-label'),
            bars: root.querySelectorAll('[title]').length,
        }),
        bound: { values: histogramValues, min: 0, max: 10, selectedRange: null },
        excluded: ['values', 'histogram', 'min', 'max', 'selectedRange', 'onChange', 'formatValue'],
    },
    {
        name: 'a CommandStepper', component: 'CommandStepper',
        render: () => (
            <CommandStepperContent activeStep={0} visitedSteps={new Set([0])}>
                <StepperPanel header='First'>First content</StepperPanel>
                <StepperPanel header='Second'>Second content</StepperPanel>
            </CommandStepperContent>
        ),
        properties: [boolean('linear'), options('orientation', ['horizontal', 'vertical']), options('headerPosition', ['top', 'bottom'])],
        original: { orientation: 'horizontal', headerPosition: 'top', linear: true },
        preview: { orientation: 'vertical', headerPosition: 'bottom', linear: false },
        changes: [{ property: 'orientation', from: 'horizontal', to: 'vertical' }, { property: 'headerPosition', from: 'top', to: 'bottom' }, { property: 'linear', from: true, to: false }],
        read: (root) => ({
            orientation: root.dataset.orientation,
            headerPosition: root.firstElementChild?.getAttribute('data-cratis-part') === 'list' ? 'top' : 'bottom',
            linear: (root.querySelectorAll<HTMLButtonElement>('button[data-cratis-part="header"]')[1]).disabled,
        }),
        bound: { activeStep: 0 },
        excluded: ['activeStep', 'visitedSteps', 'start', 'end', 'onChangeStep', 'onSubmit', 'getFieldError', 'children'],
    },
    {
        name: 'a SchemaEditor', component: 'SchemaEditor',
        render: () => <SchemaEditor schema={schema} />,
        properties: [
            options('layout', ['table', 'tree']), string('eventTypeName'), boolean('canEdit'),
            string('canNotEditReason'), boolean('allowRequired'), boolean('readOnly'),
        ],
        original: { layout: 'table' },
        preview: { layout: 'tree' },
        changes: [{ property: 'layout', from: 'table', to: 'tree' }],
        read: (root) => ({ layout: root.getAttribute('role') === 'group' ? 'tree' : 'table' }),
        bound: { schema },
        excluded: ['schema', 'onChange', 'onSave', 'onCancel', 'editMode', 'typeFormats', 'labels', 'header', 'footer', 'isPropertyProtected'],
    },
];

for (const { name, component, render, properties, original, preview, changes, read, bound, excluded } of cases) {
    describe(`when previewing ${name} presentation`, () => {
        let screen: ScreenInTheDom;
        const onActivate = vi.fn();
        // A preview can replace the root element (the SchemaEditor swaps layouts), so it is looked up afresh.
        const rootOf = () => document.querySelector<HTMLElement>(`[data-cratis-component="${component}"]`)!;
        beforeEach(async () => {
            screen = await mountScreen(<CratisComponentsProvider>{render(onActivate)}</CratisComponentsProvider>);
        });

        afterEach(async () => {
            onActivate.mockClear();
            await unmountScreen(screen);
        });

        it('should list the described presentation properties of the picked component', () => {
            const listed = describeComponentElement(rootOf()).presentationProperties
                .map(({ name: property, type, values }) => ({ name: property, type, ...(values ? { values } : {}) }));
            expect(listed).to.deep.equal(properties);
            expect(rootOf().dataset.cratisComponentInstance).to.be.a('string').and.not.equal('');
        });

        it('should not describe data, content or behavior props', () => {
            const names = describeComponentElement(rootOf()).presentationProperties.map(({ name: property }) => property);
            expect(names.filter((property) => excluded.includes(property))).to.deep.equal([]);
        });

        it('should change the rendered component while previewing and keep the other props untouched', async () => {
            const registered = registeredComponentFor(rootOf())!.props;
            await act(async () => { previewPresentationChanges(rootOf(), changes); });
            expect(read(rootOf())).to.deep.include(preview);
            expect(registeredComponentFor(rootOf())!.props).to.equal(registered);
            expect(registeredComponentFor(rootOf())!.props).to.deep.include(bound);
            expect(onActivate.mock.calls).to.have.length(0);
        });

        it('should restore the original presentation when the preview ends', async () => {
            let revert!: () => void;
            await act(async () => { revert = previewPresentationChanges(rootOf(), changes); });
            await act(async () => { revert(); revert(); });
            expect(read(rootOf())).to.deep.include(original);
        });
    });
}
