// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ReactNode } from 'react';
import { Button as AriaButton, SelectValue } from 'react-aria-components/Select';
import { asReactAriaButtonProps } from '../Common/reactAriaProps';
import { classNames } from '../ClassNames/classNames';
import type { DropdownBranchProps } from './DropdownBranchProps';
import { flag, type DropdownParts } from './dropdownAttributes';
import { renderTriggerWithOpenState } from './renderTriggerWithOpenState';

/** The states the value and indicator parts of the trigger reflect. */
interface TriggerPartStates {
    pt: DropdownParts;
    disabled: boolean | undefined;
    invalid: boolean;
    open: boolean;
    selected: boolean;
}

const triggerClassName = (pt: DropdownParts) =>
    classNames('cratis-dropdown__trigger', pt?.input?.className, pt?.trigger?.className);

const triggerStyle = (pt: DropdownParts) => ({ ...pt?.input?.style, ...pt?.trigger?.style });

const renderValue = ({ pt, disabled, invalid, open, selected }: TriggerPartStates, text: ReactNode) => (
    <SelectValue
        {...pt?.value}
        className={classNames('cratis-dropdown__value', pt?.value?.className)}
        data-cratis-part='value'
        data-disabled={disabled || undefined}
        data-invalid={invalid || undefined}
        data-open={open || undefined}
        data-selected={selected || undefined}
    >
        {text}
    </SelectValue>
);

const renderIndicator = ({ pt, disabled, invalid, open }: TriggerPartStates, expandIcon: ReactNode) => (
    <span
        {...pt?.indicator}
        className={classNames('cratis-dropdown__indicator', pt?.indicator?.className)}
        data-cratis-part='indicator'
        data-disabled={disabled || undefined}
        data-invalid={invalid || undefined}
        data-open={open || undefined}
        aria-hidden='true'
    >
        {expandIcon}
    </span>
);

/** The Select trigger: the button holding the selected value and the expand indicator. */
export const SingleSelectTrigger = <T,>({ props, state, handlers }: DropdownBranchProps<T>) => {
    const { pt, placeholder, disabled, tabIndex } = props;
    const { selectedKey, selectedOption, isOpen, effectiveInvalid } = state;
    const selected = selectedKey !== null;
    const partStates: TriggerPartStates = { pt, disabled, invalid: effectiveInvalid, open: isOpen, selected };

    return (
        <AriaButton
            {...asReactAriaButtonProps(pt?.trigger)}
            ref={handlers.applyTriggerState}
            id={state.triggerId}
            excludeFromTabOrder={tabIndex === -1}
            aria-invalid={flag(effectiveInvalid)}
            className={triggerClassName(pt)}
            style={triggerStyle(pt)}
            data-cratis-part='trigger'
            data-disabled={disabled || undefined}
            data-invalid={effectiveInvalid || undefined}
            data-selected={selected || undefined}
            render={renderTriggerWithOpenState}
        >
            {renderValue(partStates, selectedOption?.label ?? placeholder)}
            {renderIndicator(partStates, state.expandIcon)}
        </AriaButton>
    );
};
