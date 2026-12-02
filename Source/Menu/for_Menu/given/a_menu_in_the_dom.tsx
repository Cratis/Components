// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Menu, type MenuProps } from '../../Menu';
import { MenuItem } from '../../MenuItem';

/** A menu mounted into a real document with a trigger button and a button outside it. */
export interface MenuInTheDom {
    container: HTMLDivElement;
    root: Root;
    /** Every value the menu reported through `onOpenChange`, in order. */
    openChanges: boolean[];
    trigger: () => HTMLButtonElement;
    outside: () => HTMLButtonElement;
}

type MenuOptions = Partial<Omit<MenuProps, 'children'>> & { children?: MenuProps['children']; controlled?: boolean };

const defaultItems: MenuProps['children'] = () => (
    <>
        <MenuItem onSelect={() => undefined}>First</MenuItem>
        <MenuItem disabled>Disabled</MenuItem>
        <MenuItem onSelect={() => undefined}>Second</MenuItem>
        <MenuItem onSelect={() => undefined}>Third</MenuItem>
    </>
);

const Host = ({ options, openChanges }: { options: MenuOptions; openChanges: boolean[] }) => {
    const { controlled, children = defaultItems, ...menuProps } = options;
    const [open, setOpen] = useState(false);
    const control = controlled
        ? { open, onOpenChange: (next: boolean) => { openChanges.push(next); setOpen(next); } }
        : { onOpenChange: (next: boolean) => { openChanges.push(next); } };
    return (
        <>
            <Menu
                label='Row actions'
                trigger={(props) => <button type='button' data-testid='trigger' {...props}>Actions</button>}
                {...menuProps}
                {...control}
            >
                {children}
            </Menu>
            <button type='button' data-testid='outside'>Outside</button>
        </>
    );
};

/** Renders a menu with four items, the second disabled. */
export const renderMenu = async (options: MenuOptions = {}): Promise<MenuInTheDom> => {
    // SAFETY: React reads this process-wide test flag from globalThis.
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const openChanges: boolean[] = [];
    await act(async () => root.render(<Host options={options} openChanges={openChanges} />));
    return {
        container,
        root,
        openChanges,
        trigger: () => container.querySelector<HTMLButtonElement>('[data-testid="trigger"]')!,
        outside: () => container.querySelector<HTMLButtonElement>('[data-testid="outside"]')!,
    };
};

export const unmount = async (menu: MenuInTheDom) => {
    await act(async () => menu.root.unmount());
    menu.container.remove();
};

export const click = (element: Element) => act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
});

export const press = (element: Element, key: string, init: KeyboardEventInit = {}) => act(async () => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
});

export const pressOutside = (element: Element) => act(async () => {
    element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
});

export const openMenu = async (menu: MenuInTheDom) => {
    await click(menu.trigger());
};

/** The open panel, or null. */
export const panel = (): HTMLElement | null => document.body.querySelector('[data-cratis-component="Menu"]');

export const items = (): HTMLElement[] => Array.from(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'));
