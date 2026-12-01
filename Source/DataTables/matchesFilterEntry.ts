// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import {
    DataTableFilterMatchMode,
    type DataTableFilterConstraint,
    type DataTableFilterEntry,
} from './DataTableFilterMeta';
import { resolveDataTableFilterMatcher } from './DataTableFilterMatcherRegistry';

const dateNumber = (value: unknown) => {
    // A cloned Date is normalized in place so caller-owned Date instances (row
    // values and filter constraints alike) are never mutated by comparison.
    const date =
        value instanceof Date ? new Date(value.getTime()) : new Date(String(value));
    return Number.isNaN(date.getTime()) ? undefined : date.setHours(0, 0, 0, 0);
};

/**
 * The first constraint of a filter entry, which is what the column filter menu edits.
 * @param entry The filter entry, if any.
 * @returns Its first constraint, or undefined.
 */
export const firstConstraint = (
    entry: DataTableFilterEntry | undefined,
): DataTableFilterConstraint | undefined =>
    entry && 'constraints' in entry ? entry.constraints[0] : entry;

interface MatchOperands {
    value: unknown;
    filter: unknown;
    valueText: string;
    filterText: string;
    valueNumber: number;
    filterNumber: number;
}

type BuiltInMatcher = (operands: MatchOperands) => boolean;

const operandsFor = (value: unknown, filter: unknown): MatchOperands => ({
    value,
    filter,
    valueText: String(value ?? '').toLocaleLowerCase(),
    filterText: String(filter).toLocaleLowerCase(),
    valueNumber: typeof value === 'number' ? value : Number(value),
    filterNumber: typeof filter === 'number' ? filter : Number(filter),
});

const isEqual = ({ value, filter, valueText, filterText }: MatchOperands) =>
    Object.is(value, filter) || valueText === filterText;

const isRange = (filter: unknown): filter is unknown[] =>
    Array.isArray(filter) && filter.length >= 2;

const isWithin = (valueNumber: number, range: unknown[]) =>
    valueNumber >= Number(range[0]) && valueNumber <= Number(range[1]);

const isBetween = ({ filter, valueNumber }: MatchOperands) =>
    isRange(filter) && isWithin(valueNumber, filter);

const isIn = ({ value, filter }: MatchOperands) =>
    Array.isArray(filter) && filter.some((item) => Object.is(item, value));

const isDateBefore = ({ value, filter }: MatchOperands) =>
    (dateNumber(value) ?? Infinity) < (dateNumber(filter) ?? -Infinity);

const isDateAfter = ({ value, filter }: MatchOperands) =>
    (dateNumber(value) ?? -Infinity) > (dateNumber(filter) ?? Infinity);

const builtInMatchers = new Map<string, BuiltInMatcher>([
    [DataTableFilterMatchMode.StartsWith, ({ valueText, filterText }) => valueText.startsWith(filterText)],
    [DataTableFilterMatchMode.Contains, ({ valueText, filterText }) => valueText.includes(filterText)],
    [DataTableFilterMatchMode.NotContains, ({ valueText, filterText }) => !valueText.includes(filterText)],
    [DataTableFilterMatchMode.EndsWith, ({ valueText, filterText }) => valueText.endsWith(filterText)],
    [DataTableFilterMatchMode.Equals, isEqual],
    [DataTableFilterMatchMode.NotEquals, (operands) => !isEqual(operands)],
    [DataTableFilterMatchMode.In, isIn],
    [DataTableFilterMatchMode.Between, isBetween],
    [DataTableFilterMatchMode.LessThan, ({ valueNumber, filterNumber }) => valueNumber < filterNumber],
    [DataTableFilterMatchMode.LessThanOrEqual, ({ valueNumber, filterNumber }) => valueNumber <= filterNumber],
    [DataTableFilterMatchMode.GreaterThan, ({ valueNumber, filterNumber }) => valueNumber > filterNumber],
    [DataTableFilterMatchMode.GreaterThanOrEqual, ({ valueNumber, filterNumber }) => valueNumber >= filterNumber],
    [DataTableFilterMatchMode.DateIs, ({ value, filter }) => dateNumber(value) === dateNumber(filter)],
    [DataTableFilterMatchMode.DateIsNot, ({ value, filter }) => dateNumber(value) !== dateNumber(filter)],
    [DataTableFilterMatchMode.DateBefore, isDateBefore],
    [DataTableFilterMatchMode.DateAfter, isDateAfter],
]);

const isBlankFilter = (filter: unknown) =>
    filter === null || filter === undefined || filter === '';

const builtInMatches = (
    value: unknown,
    constraint: DataTableFilterConstraint,
): boolean => {
    const filter = constraint.value;
    const mode = constraint.matchMode ?? DataTableFilterMatchMode.Contains;
    if (isBlankFilter(filter)) return true;

    const operands = operandsFor(value, filter);
    const matcher = builtInMatchers.get(mode);
    if (matcher) return matcher(operands);
    return resolveDataTableFilterMatcher(String(mode))?.(value, filter) ?? false;
};

const hasConstraintValue = (constraint: DataTableFilterConstraint) =>
    !isBlankFilter(constraint.value);

/**
 * Whether a filter entry narrows rows at all. Entries without a value match every row, so a table
 * holding only placeholder entries such as `{ value: null }` is not filtered.
 * @param entry The filter entry.
 * @returns True when at least one of its constraints has a value.
 */
export const isFilterEntryActive = (entry: DataTableFilterEntry) =>
    'constraints' in entry ? entry.constraints.some(hasConstraintValue) : hasConstraintValue(entry);

/**
 * Whether a value satisfies a filter entry, combining its constraints with the entry's operator.
 * @param value The row value.
 * @param entry The filter entry.
 * @returns True when the value matches.
 */
export const matchesFilterEntry = (value: unknown, entry: DataTableFilterEntry) => {
    if (!('constraints' in entry)) return builtInMatches(value, entry);
    // An inactive (blank) constraint matches every value, which would let it override the active
    // constraints of an OR group. Only constraints that narrow rows take part in the combination.
    const active = entry.constraints.filter(hasConstraintValue);
    if (active.length === 0) return true;

    const matches = active.map((constraint) => builtInMatches(value, constraint));
    return entry.operator?.toLowerCase() === 'or'
        ? matches.some(Boolean)
        : matches.every(Boolean);
};
