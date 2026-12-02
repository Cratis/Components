// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { UNSAFE_PortalProvider } from 'react-aria';
import type { ComponentMarkerAttributes } from '../configuration/identity/ComponentMarkerAttributes';
import type { DropdownProps } from './Dropdown';
import type { DropdownBranchProps } from './DropdownBranchProps';
import { FilterDropdown } from './FilterDropdown';
import { MultipleSelectDropdown } from './MultipleSelectDropdown';
import { SingleSelectDropdown } from './SingleSelectDropdown';
import { useDropdownHandlers } from './useDropdownHandlers';
import { useDropdownState } from './useDropdownState';

const chooseBranch = <T,>(props: DropdownProps<T>, branch: DropdownBranchProps<T>) => {
    if (props.filter) return <FilterDropdown {...branch} />;
    return props.multiple ? <MultipleSelectDropdown {...branch} /> : <SingleSelectDropdown {...branch} />;
};

/** A renderer-independent single or multiple select with stable Cratis parts. */
export const DropdownImplementation = <T = unknown,>(props: DropdownProps<T> & Partial<ComponentMarkerAttributes>) => {
    const marker = props['data-cratis-component'] === undefined ? undefined : {
        'data-cratis-component': props['data-cratis-component'],
        'data-cratis-component-id': props['data-cratis-component-id'],
        'data-cratis-component-instance': props['data-cratis-component-instance'],
    };
    const state = useDropdownState(props);
    const handlers = useDropdownHandlers(props, state);
    const { overlayEnvironment } = state;
    const branch = { props, state, handlers, marker };

    return (
        <UNSAFE_PortalProvider getContainer={overlayEnvironment.getContainer}>
            {chooseBranch(props, branch)}
        </UNSAFE_PortalProvider>
    );
};

DropdownImplementation.displayName = 'DropdownImplementation';
