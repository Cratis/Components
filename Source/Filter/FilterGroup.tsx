// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import { useConfiguredDateLocale } from '../configuration/useFormattingLocale';
import { formatComponentsMessage } from '../Localization/formatComponentsMessage';
import type { ReactNode } from 'react';
import type { FilterDefinition } from './types';
import type { FilterEditorProps } from './FilterEditorProps';
import { RangeHistogramFilter } from './RangeHistogramFilter';
import { CheckboxListFilter } from './CheckboxListFilter';
import { FilterGroupTrigger, type FilterIndicator } from './FilterGroupTrigger';

interface OptionListProps {
    filter: FilterDefinition;
    selections: Set<string>;
    onFilterToggle: (filterKey: string, optionKey: string, multi: boolean) => void;
    /** Falls back to the panel-level search placeholder when the filter group has none of its own. */
    searchPlaceholder?: string;
    isExpanded: boolean;
}

/** Adapts a `FilterDefinition`'s string/option shape onto the reusable {@link CheckboxListFilter}. */
function OptionList({
    filter,
    selections,
    onFilterToggle,
    searchPlaceholder,
    isExpanded,
}: OptionListProps) {
    return (
        <CheckboxListFilter
            options={filter.options ?? []}
            selected={selections}
            multi={filter.multi}
            searchable={filter.searchable}
            searchPlaceholder={filter.searchPlaceholder ?? searchPlaceholder}
            searchAriaLabel={filter.searchAriaLabel}
            autoFocusSearch={filter.autoFocus === true && isExpanded}
            name={`filter-${filter.key}`}
            onToggle={(optionKey) =>
                onFilterToggle(filter.key, optionKey, filter.multi ?? false)
            }
        />
    );
}

interface GroupKind {
    isDate: boolean;
    isNumeric: boolean;
    isCustom: boolean;
}

type FilterStatus = Pick<GroupKind, 'isNumeric' | 'isCustom'> & {
    hasRange: boolean;
    hasCustomValue: boolean;
    selectionCount: number;
};

function getFilterIndicators({ isNumeric, isCustom, hasRange, hasCustomValue, selectionCount }: FilterStatus) {
    const indicators: FilterIndicator[] = [];
    const isOptionList = !isNumeric && !isCustom;
    if (isOptionList && selectionCount > 0) {
        indicators.push({ kind: 'options', label: selectionCount });
    }
    if (isNumeric && hasRange) indicators.push({ kind: 'range', label: 'Range' });
    if (isCustom && hasCustomValue) indicators.push({ kind: 'custom', label: '•' });
    return indicators;
}

type ClearActionOptions = Pick<FilterGroupProps,
    'filter' | 'clearRangeAriaLabel' | 'clearFilterAriaLabel' | 'onRangeChange' | 'onCustomValueChange' | 'onFilterClear'>;

function getClearAction(status: FilterStatus, {
    filter, clearRangeAriaLabel, clearFilterAriaLabel, onRangeChange, onCustomValueChange, onFilterClear,
}: ClearActionOptions) {
    if (status.isNumeric) {
        return { available: status.hasRange, label: clearRangeAriaLabel, run: () => onRangeChange(filter.key, null) };
    }
    if (status.isCustom) {
        return { available: status.hasCustomValue, label: clearFilterAriaLabel, run: () => onCustomValueChange?.(filter.key, undefined) };
    }
    return { available: status.selectionCount > 0, label: clearFilterAriaLabel, run: () => onFilterClear(filter.key) };
}

/** Props for {@link FilterGroup}. */
export interface FilterGroupProps {
    filter: FilterDefinition;
    selections: Set<string>;
    rangeSelection: [number, number] | null | undefined;
    customValue: unknown;
    isExpanded: boolean;
    editorRender: ((props: FilterEditorProps) => ReactNode) | undefined;
    searchPlaceholder: string;
    clearFilterAriaLabel: string;
    clearRangeAriaLabel: string;
    onFilterToggle: (filterKey: string, optionKey: string, multi: boolean) => void;
    onFilterClear: (filterKey: string) => void;
    onRangeChange: (filterKey: string, range: [number, number] | null) => void;
    onExpandedFilterChange: (key: string | null) => void;
    onCustomValueChange?: (filterKey: string, value: unknown) => void;
}

interface ContentProps extends GroupKind {
    filter: FilterDefinition;
    selections: Set<string>;
    rangeSelection: [number, number] | null | undefined;
    customValue: unknown;
    isExpanded: boolean;
    editorRender: ((props: FilterEditorProps) => ReactNode) | undefined;
    searchPlaceholder: string;
    onFilterToggle: FilterGroupProps['onFilterToggle'];
    onRangeChange: FilterGroupProps['onRangeChange'];
    onCustomValueChange?: FilterGroupProps['onCustomValueChange'];
}

function FilterGroupEditor({
    filter,
    selections,
    rangeSelection,
    customValue,
    isExpanded,
    editorRender,
    searchPlaceholder,
    isDate,
    isNumeric,
    isCustom,
    onFilterToggle,
    onRangeChange,
    onCustomValueChange,
}: ContentProps) {
    const { catalog } = useCratisComponentsConfig();
    const formatLocale = useConfiguredDateLocale();
    if (isCustom && editorRender) {
        return editorRender({
            value: customValue,
            onChange: (value) => onCustomValueChange?.(filter.key, value),
        });
    }

    if (isNumeric && filter.numericRange) {
        return (
            <RangeHistogramFilter
                values={filter.numericRange.values}
                histogram={filter.numericRange.histogram}
                min={filter.numericRange.min}
                max={filter.numericRange.max}
                buckets={filter.buckets ?? 20}
                selectedRange={rangeSelection ?? null}
                onChange={(range) => onRangeChange(filter.key, range)}
                formatValue={isDate ? (value: number) => formatComponentsMessage(catalog, 'components.filter.dateRangeValue', {
                    date: new Date(value).toLocaleString(formatLocale),
                }) : undefined}
            />
        );
    }

    return (
        <OptionList
            filter={filter}
            selections={selections}
            onFilterToggle={onFilterToggle}
            searchPlaceholder={searchPlaceholder}
            isExpanded={isExpanded}
        />
    );
}

/** One collapsible filter group: its trigger/clear header and the editor for its filter type. */
export function FilterGroup({
    filter,
    selections,
    rangeSelection,
    customValue,
    isExpanded,
    editorRender,
    searchPlaceholder,
    clearFilterAriaLabel,
    clearRangeAriaLabel,
    onFilterToggle,
    onFilterClear,
    onRangeChange,
    onExpandedFilterChange,
    onCustomValueChange,
}: FilterGroupProps) {
    const isDate = filter.type === 'date';
    const isNumeric = filter.type === 'number' || isDate;
    const isCustom = filter.type === 'custom' || editorRender !== undefined;
    const status = {
        isNumeric,
        isCustom,
        hasRange: Boolean(rangeSelection),
        hasCustomValue: customValue !== undefined && customValue !== null,
        selectionCount: selections.size,
    };
    const clear = getClearAction(status, {
        filter, clearRangeAriaLabel, clearFilterAriaLabel, onRangeChange, onCustomValueChange, onFilterClear,
    });

    return (
        <div
            className={`pv-filter ${isExpanded ? 'expanded' : ''}`}
            data-selected={clear.available || undefined}
            data-open={isExpanded || undefined}
        >
            <FilterGroupTrigger
                filter={filter}
                isExpanded={isExpanded}
                canClear={clear.available}
                clearLabel={clear.label}
                indicators={getFilterIndicators(status)}
                onToggleExpanded={() => onExpandedFilterChange(isExpanded ? null : filter.key)}
                onClear={clear.run}
            />
            <div
                className={`pv-filter-content ${isExpanded ? 'expanded' : ''}`}
                data-open={isExpanded || undefined}
            >
                <FilterGroupEditor
                    filter={filter}
                    selections={selections}
                    rangeSelection={rangeSelection}
                    customValue={customValue}
                    isExpanded={isExpanded}
                    editorRender={editorRender}
                    searchPlaceholder={searchPlaceholder}
                    isDate={isDate}
                    isNumeric={isNumeric}
                    isCustom={isCustom}
                    onFilterToggle={onFilterToggle}
                    onRangeChange={onRangeChange}
                    onCustomValueChange={onCustomValueChange}
                />
            </div>
        </div>
    );
}
