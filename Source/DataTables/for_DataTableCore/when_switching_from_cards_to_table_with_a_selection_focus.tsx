// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { should } from 'chai';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { Column } from '../Column';
import { DataTableCore } from '../DataTableCore';
import { aMobileViewport } from './given/a_mobile_viewport';

should();
const data = [{ id: 1, name: 'Example Project' }];
type Row = (typeof data)[number];

describe('when switching from cards to table with a selection focus', () => {
    let container: HTMLDivElement;
    let root: Root;
    let viewport: ReturnType<typeof aMobileViewport>;
    const render = async (disabledFirst: boolean) => {
        await act(async () => root.render(
            <DataTableCore data={data} dataKey='id' emptyMessage='No rows' mobileLayout='cards' selectionMode='multiple'>
                <Column<Row> field='name' header='Enabled' body={() => <input type='checkbox' aria-label='Enabled' disabled={disabledFirst} />} />
                <Column selectionMode='multiple' />
            </DataTableCore>,
        ));
    };
    beforeEach(() => {
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        viewport = aMobileViewport();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it.each([false, true])('should focus the row selection input, not an earlier checkbox (earlier disabled: %s)', async disabledFirst => {
        await render(disabledFirst);
        container.querySelector<HTMLInputElement>('li > input[type="checkbox"]')!.focus();
        await act(async () => viewport.resize(640));
        const active = document.activeElement as HTMLInputElement;
        (active.closest('td') !== null && active.getAttribute('aria-label') !== 'Enabled' && active.type === 'checkbox').should.equal(true);
    });
    it('should not treat a focused body checkbox as the selection control', async () => {
        await render(false);
        container.querySelector<HTMLInputElement>('li dd input[type="checkbox"]')!.focus();
        await act(async () => viewport.resize(640));
        (document.activeElement!.getAttribute('aria-label') !== 'Enabled').should.equal(true);
    });
});
