// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Canvas } from '../Canvas/Canvas';
import { canvasTransformActivity } from '../Canvas/canvasTransformActivity';
import { CanvasItem } from '../Canvas/CanvasItem';
import { Menu } from '../Menu/Menu';
import { MenuItem } from '../Menu/MenuItem';
import { FloatingToolbar } from './FloatingToolbar';
import type { FloatingToolbarAction } from './FloatingToolbarAction';

const glyph = (text: string) => <span aria-hidden='true' style={{ fontWeight: 600 }}>{text}</span>;

const COLORS = [
    { id: 'yellow', label: 'Yellow', value: '#facc15' },
    { id: 'blue', label: 'Blue', value: '#60a5fa' },
    { id: 'green', label: 'Green', value: '#4ade80' },
];

const Note = ({ id, x, y, selected, onSelect }: { id: string; x: number; y: number; selected: boolean; onSelect: () => void }) => {
    const [color, setColor] = useState('yellow');
    const [pinned, setPinned] = useState(false);
    const background = COLORS.find(candidate => candidate.id === color)!.value;
    const actions: FloatingToolbarAction[] = [
        { id: 'copy', label: 'Copy', icon: glyph('⧉') },
        { id: 'pin', label: 'Pin', icon: glyph('⚑'), active: pinned, onClick: () => setPinned(value => !value) },
        ...COLORS.map((candidate, index) => ({
            id: candidate.id,
            label: candidate.label,
            swatch: candidate.value,
            active: candidate.id === color,
            separated: index === 0,
            onClick: () => setColor(candidate.id),
        })),
        { id: 'delete', label: 'Delete', icon: glyph('✕'), danger: true, separated: true },
    ];
    return (
        <CanvasItem id={id} x={x} y={y}>
            <div
                role='button'
                tabIndex={0}
                aria-label={`Note ${id}`}
                aria-pressed={selected}
                onClick={onSelect}
                style={{ width: 160, height: 90, padding: 12, boxSizing: 'border-box', background, color: '#1f2937', borderRadius: 8, outline: selected ? '2px solid #1d4ed8' : 'none' }}
            >
                Note {id}
            </div>
            {selected && <FloatingToolbar label='Note actions' actions={actions} track={canvasTransformActivity.subscribe} />}
        </CanvasItem>
    );
};

const CanvasStory = () => {
    const [selected, setSelected] = useState<string | null>(null);
    return (
        <div style={{ width: '100vw', height: '100vh' }}>
            <Canvas>
                <Note id='A' x={160} y={160} selected={selected === 'A'} onSelect={() => setSelected('A')} />
                <Note id='B' x={420} y={260} selected={selected === 'B'} onSelect={() => setSelected('B')} />
            </Canvas>
        </div>
    );
};

const PlainStory = () => {
    const [last, setLast] = useState('Nothing chosen');
    const [bold, setBold] = useState(false);
    const actions: FloatingToolbarAction[] = [
        { id: 'copy', label: 'Copy', icon: glyph('⧉'), onClick: () => setLast('Copy') },
        { id: 'bold', label: 'Bold', icon: glyph('B'), active: bold, onClick: () => setBold(value => !value) },
        { id: 'locked', label: 'Locked', icon: glyph('⚿'), disabled: true },
        { id: 'yellow', label: 'Yellow', swatch: '#facc15', separated: true, onClick: () => setLast('Yellow') },
        { id: 'delete', label: 'Delete', icon: glyph('✕'), danger: true, separated: true, onClick: () => setLast('Delete') },
    ];
    return (
        <div style={{ position: 'relative', margin: '6rem 4rem', padding: '1.5rem 2rem', border: '1px dashed var(--cratis-surface-border)' }}>
            <FloatingToolbar label='Item actions' actions={actions}>
                <Menu label='More actions' trigger={props => <button type='button' {...props}>More</button>}>
                    {() => (
                        <>
                            <MenuItem onSelect={() => setLast('Archive')}>Archive</MenuItem>
                            <MenuItem onSelect={() => setLast('Move')}>Move</MenuItem>
                        </>
                    )}
                </Menu>
            </FloatingToolbar>
            <div>Selected item</div>
            <output>{last}</output>
        </div>
    );
};

const meta = {
    title: 'FloatingToolbar/FloatingToolbar',
    component: FloatingToolbar,
    parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof FloatingToolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

const placeholder = { label: 'Actions', actions: [] };

/** A toolbar above the selected note on a canvas. Click a note to select it; panning or zooming keeps the toolbar with it at a constant size. */
export const OverCanvasItem: Story = {
    args: placeholder,
    render: () => <CanvasStory />,
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(await canvas.findByRole('button', { name: 'Note A' }));
        const body = within(document.body);
        const toolbar = await body.findByRole('toolbar', { name: 'Note actions' });
        await waitFor(() => expect(toolbar).toBeVisible());
        const actions = within(toolbar);
        actions.getByRole('button', { name: 'Copy' }).focus();
        await userEvent.keyboard('{ArrowRight}');
        await expect(actions.getByRole('button', { name: 'Pin' })).toHaveFocus();
        await userEvent.click(actions.getByRole('button', { name: 'Blue' }));
        await expect(actions.getByRole('button', { name: 'Blue' })).toHaveAttribute('aria-pressed', 'true');
        await expect(actions.getByRole('button', { name: 'Yellow' })).toHaveAttribute('aria-pressed', 'false');
        await expect(canvas.getByRole('button', { name: 'Note A' })).toHaveAttribute('aria-pressed', 'true');
    },
};

/** Icon buttons with tooltips, a toggle, a disabled action, swatches, dividers, and a menu opened from the toolbar. */
export const ActionsAndStates: Story = {
    args: placeholder,
    parameters: { layout: 'centered' },
    render: () => <PlainStory />,
    play: async ({ canvasElement }) => {
        const body = within(document.body);
        const toolbar = await body.findByRole('toolbar', { name: 'Item actions' });
        const actions = within(toolbar);
        await userEvent.click(actions.getByRole('button', { name: 'Bold' }));
        await expect(actions.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
        await expect(actions.getByRole('button', { name: 'Locked' })).toBeDisabled();
        await userEvent.click(actions.getByRole('button', { name: 'More' }));
        await waitFor(() => expect(body.getByRole('menu', { name: 'More actions' })).toBeInTheDocument());
        await userEvent.click(actions.getByRole('button', { name: 'Copy' }));
        await waitFor(() => expect(body.queryByRole('menu')).toBeNull());
        await expect(within(canvasElement).getByText('Copy')).toBeInTheDocument();
    },
};
