// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import React, { act, type ReactNode } from 'react';
import { expect } from 'chai';
import { vi } from 'vitest';
import { ActionMenubar } from '../../Common/ActionMenubar';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { FloatingToolbar } from '../../FloatingToolbar/FloatingToolbar';
import { Menu } from '../../Menu/Menu';
import type { MenuTriggerProps } from '../../Menu/MenuTriggerProps';
import { MenuItem } from '../../Menu/MenuItem';
import { Toaster } from '../../Notifications/Toaster';
import { ToolbarButton } from '../../Toolbar/ToolbarButton';
import { ToolbarContext } from '../../Toolbar/ToolbarContext';
import { ToolbarFanOutItem } from '../../Toolbar/ToolbarFanOutItem';
import { ToolbarFolder } from '../../Toolbar/ToolbarFolder';
import { ToolbarLayout } from '../../Toolbar/ToolbarLayout';
import { ToolbarSection } from '../../Toolbar/ToolbarSection';
import { previewPresentationChanges, registeredComponentFor } from '../../configuration/identity/componentInstances';
import { describeComponentElement } from '../describeComponentElement';
import { mountScreen, unmountScreen, type ScreenInTheDom } from './given/a_screen_in_the_dom';

type Property = { name: string; type: string; values?: readonly string[] };

interface ToolbarMenuCase {
    name: string;
    component: string;
    render: (onActivate: () => void) => ReactNode;
    properties: Property[];
    original: Record<string, unknown>;
    preview: Record<string, unknown>;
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
const orientation = options('orientation', ['vertical', 'horizontal']);
const tooltipPosition = options('tooltipPosition', ['top', 'right', 'bottom', 'left']);
const part = (root: HTMLElement, name: string) => root.querySelector<HTMLElement>(`[data-cratis-part="${name}"]`);
const icon = <span aria-hidden='true'>◆</span>;
const actions = [{ id: 'example', label: 'Example action', icon }];
const model = [{ label: 'Example action' }];
const trigger = (props: MenuTriggerProps) => <button type='button' {...props}>Example trigger</button>;

const cases: ToolbarMenuCase[] = [
    {
        name: 'a ToolbarButton', component: 'ToolbarButton',
        render: (onActivate) => <ToolbarButton icon={icon} title='Example tool' text='Example text' onClick={onActivate} />,
        properties: [string('title'), string('text'), boolean('active'), tooltipPosition],
        original: { title: 'Example tool', text: 'Example text', active: false },
        preview: { title: 'Preview tool', text: 'Preview text', active: true },
        read: (root) => ({ title: root.getAttribute('aria-label'), text: part(root, 'label')!.textContent, active: root.hasAttribute('data-active') }),
        bound: { icon },
        excluded: ['icon', 'onClick', 'data', 'draggable', 'onDragStart'],
    },
    {
        name: 'a ToolbarFolder', component: 'ToolbarFolder',
        render: () => <ToolbarFolder icon={icon} title='Example folder'><ToolbarButton icon={icon} title='Example tool' /></ToolbarFolder>,
        properties: [string('title'), tooltipPosition, options('folderDirection', ['right', 'left'])],
        original: { title: 'Example folder' },
        preview: { title: 'Preview folder' },
        read: (root) => ({ title: part(root, 'toolbar-folder-trigger')!.getAttribute('aria-label') }),
        bound: { icon },
        excluded: ['icon', 'items', 'onActivate', 'children', 'presentation', 'mode'],
    },
    {
        name: 'a ToolbarFanOutItem', component: 'ToolbarFanOutItem',
        render: () => <ToolbarFanOutItem icon={icon} tooltip='Example tooltip'><ToolbarButton icon={icon} title='Example tool' /></ToolbarFanOutItem>,
        properties: [string('tooltip'), tooltipPosition, options('fanOutDirection', ['right', 'left', 'up', 'down'])],
        original: { tooltip: 'Example tooltip', fanOutDirection: 'right' },
        preview: { tooltip: 'Preview tooltip', fanOutDirection: 'up' },
        read: (root) => ({
            tooltip: part(root, 'fanout-trigger')!.getAttribute('aria-label'),
            fanOutDirection: ['right', 'left', 'up', 'down'].find((direction) => part(root, 'fanout-panel')!.classList.contains(`toolbar-fanout-panel--${direction}`)),
        }),
        bound: { icon },
        excluded: ['icon', 'children'],
    },
    {
        name: 'a ToolbarLayout', component: 'ToolbarLayout',
        render: () => <ToolbarLayout name='example-layout'><ToolbarButton icon={icon} title='Example tool' /></ToolbarLayout>,
        properties: [orientation],
        original: { orientation: 'vertical' },
        preview: { orientation: 'horizontal' },
        read: (root) => ({ orientation: root.dataset.orientation }),
        bound: { name: 'example-layout' },
        excluded: ['name', 'children'],
    },
    {
        name: 'a ToolbarSection', component: 'ToolbarSection',
        render: () => <ToolbarSection activeContext='example-context'><ToolbarContext name='example-context'><ToolbarButton icon={icon} title='Example tool' /></ToolbarContext></ToolbarSection>,
        properties: [orientation],
        original: { orientation: 'vertical' },
        preview: { orientation: 'horizontal' },
        read: (root) => ({ orientation: root.dataset.orientation }),
        bound: { activeContext: 'example-context' },
        excluded: ['activeContext', 'children'],
    },
    {
        name: 'an ActionMenubar', component: 'ActionMenubar',
        render: () => <ActionMenubar model={model} aria-label='Example actions' />,
        properties: [string('aria-label')],
        original: { 'aria-label': 'Example actions' },
        preview: { 'aria-label': 'Preview actions' },
        read: (root) => ({ 'aria-label': root.getAttribute('aria-label') }),
        bound: { model },
        excluded: ['model', 'focusMode'],
    },
    {
        name: 'a Menu', component: 'Menu',
        render: () => <Menu open label='Example menu' trigger={trigger}>{() => <MenuItem label='Example item' />}</Menu>,
        properties: [string('label'), options('side', ['right', 'below'])],
        original: { label: 'Example menu' },
        preview: { label: 'Preview menu' },
        read: (root) => ({ label: root.getAttribute('aria-label') }),
        bound: { open: true, trigger },
        excluded: ['trigger', 'children', 'open', 'onOpenChange', 'role'],
    },
    {
        name: 'a MenuItem', component: 'MenuItem',
        render: () => <MenuItem label='Example item' />,
        properties: [boolean('disabled')],
        original: { disabled: false },
        preview: { disabled: true },
        read: (root) => ({ disabled: (root as HTMLButtonElement).disabled }),
        bound: { label: 'Example item' },
        excluded: ['onSelect', 'label', 'icon', 'children'],
    },
    {
        name: 'a FloatingToolbar', component: 'FloatingToolbar',
        render: () => <FloatingToolbar label='Example actions' actions={actions} />,
        properties: [string('label'), options('side', ['above', 'below']), options('align', ['start', 'center', 'end'])],
        original: { label: 'Example actions' },
        preview: { label: 'Preview actions' },
        read: (root) => ({ label: root.getAttribute('aria-label') }),
        bound: { actions },
        excluded: ['actions', 'anchor', 'track', 'children'],
    },
    {
        name: 'a Toaster', component: 'Toaster',
        render: () => <Toaster regionAriaLabel='Example notifications' />,
        properties: [
            options('position', ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right']),
            number('limit'),
            number('timeout'),
            string('dismissAriaLabel'),
            string('regionAriaLabel'),
        ],
        original: { position: 'top-right', regionAriaLabel: 'Example notifications' },
        preview: { position: 'bottom-left', regionAriaLabel: 'Preview notifications' },
        read: (root) => ({ position: root.dataset.position, regionAriaLabel: root.getAttribute('aria-label') }),
        bound: {},
        excluded: [],
    },
];

for (const { name, component, render, properties, original, preview, read, bound, excluded } of cases) {
    describe(`when previewing ${name} presentation`, () => {
        let screen: ScreenInTheDom;
        let root: HTMLElement;
        const onActivate = vi.fn();
        const changes = () => Object.keys(preview).map((property) => ({ property, from: original[property] as string, to: preview[property] as string }));

        beforeEach(async () => {
            screen = await mountScreen(<CratisComponentsProvider>{render(onActivate)}</CratisComponentsProvider>);
            // Menu, FloatingToolbar and Toaster render into a portal outside the screen container.
            root = document.querySelector<HTMLElement>(`[data-cratis-component="${component}"]`)!;
        });

        afterEach(async () => {
            onActivate.mockClear();
            await unmountScreen(screen);
        });

        it('should list the described presentation properties of the picked component', () => {
            const listed = describeComponentElement(root).presentationProperties
                .map(({ name: property, type, values }) => ({ name: property, type, ...(values ? { values } : {}) }));
            expect(listed).to.deep.equal(properties);
            expect(root.dataset.cratisComponentInstance).to.be.a('string').and.not.equal('');
        });

        it('should not describe data, content or behavior props', () => {
            const names = describeComponentElement(root).presentationProperties.map(({ name: property }) => property);
            expect(names.filter((property) => excluded.includes(property))).to.deep.equal([]);
        });

        it('should change the rendered component while previewing and keep the other props untouched', async () => {
            const registered = registeredComponentFor(root)!.props;
            await act(async () => { previewPresentationChanges(root, changes()); });
            expect(read(root)).to.deep.include(preview);
            expect(registeredComponentFor(root)!.props).to.equal(registered);
            expect(registeredComponentFor(root)!.props).to.deep.include(bound);
            expect(onActivate.mock.calls).to.have.length(0);
        });

        it('should restore the original presentation when the preview ends', async () => {
            let revert!: () => void;
            await act(async () => { revert = previewPresentationChanges(root, changes()); });
            await act(async () => { revert(); revert(); });
            expect(read(root)).to.deep.include(original);
        });
    });
}
