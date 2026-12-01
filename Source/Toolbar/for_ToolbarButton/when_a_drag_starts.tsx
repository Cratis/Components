// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import type React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { ToolbarButton } from '../ToolbarButton';
import { ToolbarDragContext } from '../ToolbarDragContext';

vi.mock('../../Common/Tooltip', () => ({
    Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

describe.each([
    ['data', { tool: 'pencil' }, '{"tool":"pencil"}'],
    ['no data', undefined, 'null'],
] as const)('when a drag starts on a ToolbarButton with %s', (_description, data, serialized) => {
    let container: HTMLDivElement;
    let root: Root;
    let stored: Record<string, string>;
    let dataTransfer: DataTransfer;
    let calls: [string, unknown][];

    beforeEach(async () => {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
        stored = {};
        calls = [];
        dataTransfer = {
            setData: (type: string, value: string) => { stored[type] = value; },
            effectAllowed: 'none',
        } as unknown as DataTransfer;
        await act(async () => root.render(
            <ToolbarDragContext value={{ draggable: true, onItemDragStart: (item) => calls.push(['toolbar', item]) }}>
                <ToolbarButton title='Draw' data={data} onDragStart={(item) => calls.push(['button', item])} />
            </ToolbarDragContext>,
        ));
        const event = new Event('dragstart', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
        await act(async () => { container.querySelector('button')!.dispatchEvent(event); });
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
    });

    it('should serialize the data for drop targets', () => stored['application/json'].should.equal(serialized));
    it('should allow copying', () => dataTransfer.effectAllowed.should.equal('copy'));
    it('should notify the button before the toolbar', () => calls.should.deep.equal([['button', data], ['toolbar', data]]));
});
