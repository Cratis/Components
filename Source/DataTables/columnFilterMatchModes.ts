// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import {
    DataTableFilterMatchMode,
    type DataTableFilterMatchMode as FilterMatchMode,
} from './DataTableFilterMeta';
import type { ColumnFilterDataType, ColumnFilterMenuLabels } from './ColumnFilterMenu';

export interface MatchModeOption {
    label: string;
    value: FilterMatchMode;
}

const modeOptions = (pairs: [string, FilterMatchMode][]): MatchModeOption[] =>
    pairs.map(([label, value]) => ({ label, value }));

// A column that filters over a known set of values has only two questions worth asking of it - is it
// this one, or is it not - so the free-text and numeric comparisons are not offered for it.
const valueMatchModeOptions: MatchModeOption[] = modeOptions([
    ['Equals', DataTableFilterMatchMode.Equals],
    ['Not equals', DataTableFilterMatchMode.NotEquals],
]);

const matchModesByDataType: Record<ColumnFilterDataType, MatchModeOption[]> = {
    numeric: modeOptions([
        ['Equals', DataTableFilterMatchMode.Equals],
        ['Not equals', DataTableFilterMatchMode.NotEquals],
        ['Less than', DataTableFilterMatchMode.LessThan],
        ['Less than or equal', DataTableFilterMatchMode.LessThanOrEqual],
        ['Greater than', DataTableFilterMatchMode.GreaterThan],
        ['Greater than or equal', DataTableFilterMatchMode.GreaterThanOrEqual],
    ]),
    date: modeOptions([
        ['Date is', DataTableFilterMatchMode.DateIs],
        ['Date is not', DataTableFilterMatchMode.DateIsNot],
        ['Before', DataTableFilterMatchMode.DateBefore],
        ['After', DataTableFilterMatchMode.DateAfter],
    ]),
    boolean: modeOptions([['Equals', DataTableFilterMatchMode.Equals]]),
    text: modeOptions([
        ['Contains', DataTableFilterMatchMode.Contains],
        ['Starts with', DataTableFilterMatchMode.StartsWith],
        ['Ends with', DataTableFilterMatchMode.EndsWith],
        ['Equals', DataTableFilterMatchMode.Equals],
        ['Not contains', DataTableFilterMatchMode.NotContains],
        ['Not equals', DataTableFilterMatchMode.NotEquals],
    ]),
};

const defaultModesByDataType: Record<ColumnFilterDataType, FilterMatchMode> = {
    text: DataTableFilterMatchMode.Contains,
    date: DataTableFilterMatchMode.DateIs,
    numeric: DataTableFilterMatchMode.Equals,
    boolean: DataTableFilterMatchMode.Equals,
};

export const defaultModeFor = (
    dataType: ColumnFilterDataType,
    hasKnownValues = false,
): FilterMatchMode =>
    hasKnownValues
        ? DataTableFilterMatchMode.Equals
        : (defaultModesByDataType[dataType] ?? DataTableFilterMatchMode.Equals);

/**
 * The match mode a column filter draft starts from. A column filtered over a known set of values
 * only offers equality, so a saved constraint with any other mode (a free-text `contains`, say) is
 * edited as Equals rather than silently keeping a mode the editor cannot show or change. The
 * applied constraint itself is untouched until the user applies the draft.
 */
export const resolveDraftMode = (
    dataType: ColumnFilterDataType,
    hasKnownValues: boolean,
    savedMode: FilterMatchMode | undefined,
): FilterMatchMode => {
    if (savedMode === undefined) return defaultModeFor(dataType, hasKnownValues);
    const isEquality = valueMatchModeOptions.some(option => option.value === savedMode);
    return hasKnownValues && !isEquality ? DataTableFilterMatchMode.Equals : savedMode;
};

const offeredModes = (dataType: ColumnFilterDataType, hasKnownValues: boolean): MatchModeOption[] =>
    hasKnownValues ? valueMatchModeOptions : (matchModesByDataType[dataType] ?? matchModesByDataType.text);

/** The localized match modes on offer, with the current draft mode appended when it is not one of them. */
export const buildModeOptions = (
    dataType: ColumnFilterDataType,
    hasKnownValues: boolean,
    draftMode: FilterMatchMode,
    matchModeLabel: ColumnFilterMenuLabels['matchModeLabel'],
): MatchModeOption[] => {
    const options = offeredModes(dataType, hasKnownValues).map(option => ({
        ...option,
        label: matchModeLabel(option.value, option.label),
    }));
    return hasKnownValues || options.some(option => option.value === draftMode)
        ? options
        : [...options, { label: matchModeLabel(draftMode, String(draftMode)), value: draftMode }];
};
