// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../Common/Button';
import { Menu } from './Menu';
import { MenuItem } from './MenuItem';

const ItemMenu = () => {
    const [last, setLast] = useState('Nothing chosen');
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Menu label='Row actions' align='start' trigger={(props) => <Button {...props}>Actions</Button>}>
                {() => (
                    <>
                        <MenuItem onSelect={() => setLast('Rename')}>Rename</MenuItem>
                        <MenuItem onSelect={() => setLast('Duplicate')}>Duplicate</MenuItem>
                        <MenuItem disabled>Archive</MenuItem>
                        <MenuItem onSelect={() => setLast('Delete')}>Delete</MenuItem>
                    </>
                )}
            </Menu>
            <span>{last}</span>
        </div>
    );
};

const FormMenu = () => {
    const [name, setName] = useState('Quarterly report');
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Menu label='Rename' role='dialog' width={260} trigger={(props) => <Button {...props}>Rename</Button>}>
                {close => (
                    <form
                        style={{ display: 'grid', gap: '0.5rem', padding: '0.5rem' }}
                        onSubmit={(event) => {
                            event.preventDefault();
                            setName(String(new FormData(event.currentTarget).get('name')));
                            close();
                        }}
                    >
                        <input name='name' aria-label='Name' defaultValue={name} />
                        <button type='submit'>Save</button>
                    </form>
                )}
            </Menu>
            <span>{name}</span>
        </div>
    );
};

const meta = {
    title: 'Menu/Menu',
    component: Menu,
    parameters: { layout: 'centered' },
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof meta>;

const noTrigger = { label: 'Menu', trigger: () => null, children: () => null };

export const Items: Story = {
    args: noTrigger,
    render: () => <ItemMenu />,
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'Actions' }));
        const body = within(document.body);
        await waitFor(() => expect(body.getByRole('menu', { name: 'Row actions' })).toBeInTheDocument());
        await userEvent.click(body.getByRole('menuitem', { name: 'Duplicate' }));
        await waitFor(() => expect(body.queryByRole('menu')).toBeNull());
        await expect(canvas.getByText('Duplicate')).toBeInTheDocument();
    },
};

export const FormInPanel: Story = {
    args: noTrigger,
    render: () => <FormMenu />,
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'Rename' }));
        const body = within(document.body);
        await waitFor(() => expect(body.getByRole('dialog', { name: 'Rename' })).toBeInTheDocument());
        const input = body.getByRole('textbox', { name: 'Name' });
        await userEvent.clear(input);
        await userEvent.type(input, 'Annual report');
        await userEvent.click(body.getByRole('button', { name: 'Save' }));
        await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
        await expect(canvas.getByText('Annual report')).toBeInTheDocument();
    },
};
