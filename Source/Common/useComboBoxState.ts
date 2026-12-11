// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useState, type Key, type KeyboardEvent } from 'react';
import type { ComboBoxProps } from './ComboBox';
import { ACTION_KEY, useComboBoxItems } from './useComboBoxItems';

type MenuTrigger = 'focus' | 'input' | 'manual';

const valueForInput = (text: string, options: ComboBoxProps['options']) => {
    if (text === '') return null;
    return options.find(option => !option.disabled && option.label === text)?.key ?? text;
};

export const useComboBoxState = (props: ComboBoxProps) => {
    const { options, value, onChange, inputValue: controlledInputValue, onInputChange, openOnFocus = false, action, allowFreeText = false } = props;
    const optionLabel = (key: string | null) => options.find(option => option.key === key)?.label;
    const selectedOptionLabel = optionLabel(value);
    const selectedLabel = selectedOptionLabel ?? (allowFreeText ? value ?? '' : '');
    const [uncontrolledInputValue, setUncontrolledInputValue] = useState(selectedLabel);
    const [editing, setEditing] = useState(false);
    const [restoringText, setRestoringText] = useState(false);
    // Opening by trigger, ArrowDown, or focus is not a search: show all options rather than only
    // the selected label. This mirrors React Aria's showAllItems before it sees the filtered items.
    const [showAllOptions, setShowAllOptions] = useState(false);
    // External resets and late options show the selected label; while editing, the text is the user's.
    useEffect(() => {
        if (!editing && controlledInputValue === undefined) setUncontrolledInputValue(selectedLabel);
    }, [selectedLabel, editing, controlledInputValue]);
    // A restored label is not a search. Let React Aria see it without reopening the popup.
    useEffect(() => {
        if (restoringText) setRestoringText(false);
    }, [restoringText]);
    const inputValue = controlledInputValue ?? uncontrolledInputValue;
    const setInputValue = (text: string) => {
        // Changed text is a search again, whatever opened the list.
        if (text !== inputValue) setShowAllOptions(false);
        if (controlledInputValue === undefined) setUncontrolledInputValue(text);
        onInputChange?.(text);
    };
    const openChanged = (isOpen: boolean, trigger?: MenuTrigger) => {
        setEditing(isOpen);
        setShowAllOptions(isOpen && (trigger === 'manual' || (trigger === 'focus' && openOnFocus)));
    };
    const items = useComboBoxItems(props, inputValue, showAllOptions);
    const select = (key: Key | null) => {
        if (key === ACTION_KEY) {
            void action?.onAction(inputValue);
            return;
        }
        // React Aria clears its selected key when committing custom text. Only our text commit reports that value.
        if (allowFreeText && key === null) return;
        const next = key === null ? null : String(key);
        if (!allowFreeText || next !== value) onChange(next);
        setInputValue(optionLabel(next) ?? '');
    };
    const restoreInput = (text: string) => {
        setRestoringText(true);
        setInputValue(text);
    };
    const commitText = () => {
        if (inputValue === selectedLabel) return false;
        const next = valueForInput(inputValue, options);
        if (next !== value) onChange(next);
        // Resolve a typed key the same way as an externally supplied value.
        const nextLabel = optionLabel(next) ?? inputValue;
        if (nextLabel !== inputValue) restoreInput(nextLabel);
        return true;
    };
    const handleTextKey = (event: KeyboardEvent) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape' && inputValue !== selectedLabel) restoreInput(selectedLabel);
        if (event.key !== 'Enter') return;
        // A highlighted option or action belongs to React Aria's normal selection path.
        if (event.currentTarget.hasAttribute('aria-activedescendant')) return;
        if (commitText()) event.preventDefault();
    };
    const menuTrigger: MenuTrigger = restoringText ? 'manual' : openOnFocus ? 'focus' : 'input';
    return {
        inputValue, setInputValue, openChanged, setEditing, items, select, menuTrigger,
        selectedKey: allowFreeText && selectedOptionLabel === undefined ? null : value,
        freeTextEvents: allowFreeText && !props.disabled && !props.readOnly
            ? { onBlur: commitText, onKeyDown: handleTextKey }
            : undefined,
    };
};
