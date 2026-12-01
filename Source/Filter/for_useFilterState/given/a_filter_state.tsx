// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { FilterDefinition } from '../../types';
import { useFilterState, type UseFilterStateResult } from '../../useFilterState';

const Probe = ({ filters, onResult }: { filters: FilterDefinition[] | undefined; onResult: (result: UseFilterStateResult) => void }) => {
    onResult(useFilterState(filters));
    return null;
};

/** Hosts useFilterState in a rendered component so specs can drive it and read its latest result. */
export class a_filter_state {
    result!: UseFilterStateResult;
    private readonly container = document.createElement('div');
    private root: Root | undefined;

    async render(filters: FilterDefinition[] | undefined) {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        this.root ??= createRoot(this.container);
        await act(async () => this.root!.render(<Probe filters={filters} onResult={(result) => { this.result = result; }} />));
    }

    async perform(action: (state: UseFilterStateResult) => void) {
        await act(async () => action(this.result));
    }

    selected(filterKey: string) {
        return [...(this.result.filterValues[filterKey] ?? [])];
    }

    async unmount() {
        await act(async () => this.root?.unmount());
    }
}
