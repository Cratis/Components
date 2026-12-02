// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { expect } from 'chai';
import { afterEach, describe, it, vi } from 'vitest';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../../Common/for_Primitives/given/a_primitive_dom';
import { FilterGroup, type FilterGroupProps } from '../FilterGroup';

describe('when showing applied filters', () => {
    let mounted: MountedPrimitive;
    const mount = async (overrides: Partial<FilterGroupProps> = {}) => {
        const props: FilterGroupProps = {
            filter: { key: 'examples', label: 'Examples', searchable: false },
            selections: new Set(),
            rangeSelection: null,
            customValue: undefined,
            isExpanded: false,
            editorRender: undefined,
            searchPlaceholder: 'Search examples',
            clearFilterAriaLabel: 'Clear examples',
            clearRangeAriaLabel: 'Clear example range',
            onFilterToggle: vi.fn(),
            onFilterClear: vi.fn(),
            onRangeChange: vi.fn(),
            onExpandedFilterChange: vi.fn(),
            onCustomValueChange: vi.fn(),
            ...overrides,
        };
        mounted = await mountPrimitive(<FilterGroup {...props} />);
        return props;
    };
    const toggle = () => mounted.container.querySelector<HTMLButtonElement>('button[aria-expanded]')!;

    afterEach(async () => {
        await unmountPrimitive(mounted);
    });

    it('should show the option count and request expansion or clearing', async () => {
        const props = await mount({ selections: new Set(['first', 'second']) });
        const clear = mounted.container.querySelector<HTMLButtonElement>('[aria-label="Clear examples"]')!;
        expect(toggle().textContent).to.include('2');
        await act(async () => {
            toggle().click();
            clear.click();
        });
        expect(vi.mocked(props.onExpandedFilterChange).mock.calls).to.deep.equal([['examples']]);
        expect(vi.mocked(props.onFilterClear).mock.calls).to.deep.equal([['examples']]);
    });

    it('should show both indicators but clear the range when a numeric group uses a custom editor', async () => {
        const props = await mount({
            filter: { key: 'examples', label: 'Examples', type: 'number' },
            rangeSelection: [1, 3],
            customValue: false,
            editorRender: () => <span>Custom editor</span>,
        });
        const clear = mounted.container.querySelector<HTMLButtonElement>('[aria-label="Clear example range"]')!;
        expect(toggle().textContent).to.include('Range');
        expect(toggle().textContent).to.include('•');
        expect(mounted.container.textContent).to.include('Custom editor');
        await act(async () => clear.click());
        expect(vi.mocked(props.onRangeChange).mock.calls).to.deep.equal([['examples', null]]);
        expect(vi.mocked(props.onCustomValueChange!).mock.calls).to.deep.equal([]);
    });
});
