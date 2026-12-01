// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { Meta, StoryObj } from '@storybook/react';
import { type CSSProperties, useRef } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { CanvasControls } from './CanvasControls';

const meta = {
    title: 'Canvas/CanvasControls',
    component: CanvasControls,
    parameters: { layout: 'fullscreen' },
    tags: ['autodocs'],
    args: {
        getZoom: () => 1,
        onZoomIn: fn(),
        onZoomOut: fn(),
        onZoomReset: fn(),
        onHelp: fn(),
        showMinimapToggle: true,
    },
    decorators: [
        (Story) => (
            <div style={{ position: 'relative', width: '100vw', height: '20rem' }}>
                <Story />
            </div>
        ),
    ],
} satisfies Meta<typeof CanvasControls>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Standalone controls expose named zoom, minimap, and optional help actions. */
export const Playground: Story = {
    play: async ({ args, canvasElement }) => {
        const canvas = within(canvasElement);
        // These buttons only handle click; avoid userEvent's timer-driven pointer sequence
        // while testing the callbacks and the rendered minimap state.
        // element.click() skips userEvent's actionability checks, so assert them explicitly.
        const clickable = async (name: string) => {
            const button = canvas.getByRole('button', { name });
            await expect(button).toBeVisible();
            await expect(button).toBeEnabled();
            return button;
        };
        (await clickable('Zoom In')).click();
        await expect(args.onZoomIn).toHaveBeenCalledOnce();
        (await clickable('Help')).click();
        await expect(args.onHelp).toHaveBeenCalledOnce();
        (await clickable('Toggle minimap')).click();
        await waitFor(() => expect(canvasElement.querySelector('.canvas-minimap')).toBeVisible());
    },
};

/** A host-owned zoom value and localized accessible names remain synchronized. */
export const LocalizedControlledZoom: Story = {
    render: (args) => {
        const LocalizedControlledZoomDemo = () => {
            const zoom = useRef(0.75);
            return (
                <CanvasControls
                    {...args}
                    getZoom={() => zoom.current}
                    labels={{
                        zoomOut: 'Reduce scale',
                        resetZoom: 'Reset scale',
                        zoomIn: 'Increase scale',
                        help: 'Open help',
                    }}
                    onZoomIn={() => {
                        zoom.current += 0.25;
                    }}
                    onZoomOut={() => {
                        zoom.current -= 0.25;
                    }}
                    onZoomReset={() => {
                        zoom.current = 1;
                    }}
                    showMinimapToggle={false}
                />
            );
        };
        return <LocalizedControlledZoomDemo />;
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const readout = canvas.getByRole('button', { name: 'Reset scale, 75%' });
        await expect(readout).toHaveTextContent('75%');
        await userEvent.click(canvas.getByRole('button', { name: 'Increase scale' }));
        await expect(readout).toHaveTextContent('100%');
        await expect(readout).toHaveAccessibleName('Reset scale, 100%');
        await userEvent.click(canvas.getByRole('button', { name: 'Reduce scale' }));
        await expect(readout).toHaveTextContent('75%');
        await expect(readout).toHaveAccessibleName('Reset scale, 75%');
    },
};

/** Replacement glyphs from a host's own icon set; the accessible names stay with the labels. */
export const ReplacementIcons: Story = {
    args: {
        icons: {
            toggleMinimap: <span aria-hidden='true'>▦</span>,
            zoomOut: <span aria-hidden='true'>−</span>,
            zoomIn: <span aria-hidden='true'>+</span>,
            help: <span aria-hidden='true'>?</span>,
        },
    },
    play: async ({ args, canvasElement }) => {
        const canvas = within(canvasElement);
        const zoomIn = canvas.getByRole('button', { name: 'Zoom In' });
        await expect(zoomIn).toHaveTextContent('+');
        await expect(zoomIn.querySelector('svg')).toBeNull();
        await userEvent.click(zoomIn);
        await expect(args.onZoomIn).toHaveBeenCalledOnce();
    },
};

/** A host that already moves the canvas by its viewport inset keeps the bar at the edge. */
export const WithoutViewportInsets: Story = {
    args: { followViewportInsets: false, placement: 'bottom-right' },
    decorators: [
        (Story) => (
            <div style={{ '--canvas-viewport-right': '12rem' } as CSSProperties}>
                <Story />
            </div>
        ),
    ],
    play: async ({ canvasElement }) => {
        const bar = canvasElement.querySelector('.canvas-controls-glass')?.parentElement;
        if (!bar) throw new Error('Canvas controls did not render.');
        await expect(bar.style.right).toBe('1rem');
    },
};
