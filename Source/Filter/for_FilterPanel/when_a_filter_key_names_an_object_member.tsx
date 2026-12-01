// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { FilterPanel } from '../FilterPanel';
import type { FilterDefinition } from '../types';

describe('when a filter key names an object member', () => {
    let container: HTMLDivElement;
    let root: Root;
    let error: unknown;

    beforeEach(async () => {
        // SAFETY: React reads this process-wide test flag from globalThis.
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container, { onUncaughtError: (caught) => { error = caught; } });
        const filters: FilterDefinition[] = [
            {
                key: 'constructor',
                label: 'Constructor',
                type: 'string',
                options: [{ key: 'one', label: 'One', value: 'one' }],
            },
        ];

        await act(async () => {
            root.render(
                <FilterPanel
                    isOpen
                    filters={filters}
                    filterValues={{}}
                    rangeValues={{}}
                    customValues={{}}
                    expandedFilterKey='constructor'
                    anchorRef={createRef<HTMLButtonElement>()}
                    onClose={() => undefined}
                    onFilterToggle={() => undefined}
                    onFilterClear={() => undefined}
                    onRangeChange={() => undefined}
                    onExpandedFilterChange={() => undefined}
                />,
            );
        });
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        document.body.innerHTML = '';
    });

    it('should render without error', () => (error === undefined).should.be.true);
    it('should list the option of the filter', () =>
        document.body.textContent!.includes('One').should.be.true);
});
