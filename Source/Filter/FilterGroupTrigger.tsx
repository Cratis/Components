// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCratisIcon } from '../configuration/useCratisIcon';
import type { FilterDefinition } from './types';

export type FilterIndicator = { kind: 'options' | 'range' | 'custom'; label: number | 'Range' | '•' };

interface TriggerProps {
    filter: FilterDefinition;
    isExpanded: boolean;
    canClear: boolean;
    clearLabel: string;
    indicators: FilterIndicator[];
    onToggleExpanded: () => void;
    onClear: () => void;
}

export function FilterGroupTrigger({
    filter,
    isExpanded,
    canClear,
    clearLabel,
    indicators,
    onToggleExpanded,
    onClear,
}: TriggerProps) {
    const icon = useCratisIcon();

    return (
        <div
            className='pv-filter-trigger'
            data-selected={canClear || undefined}
            data-open={isExpanded || undefined}
        >
            <button
                type='button'
                className='pv-filter-toggle'
                aria-expanded={isExpanded}
                data-selected={canClear || undefined}
                data-open={isExpanded || undefined}
                data-pressed={isExpanded || undefined}
                onClick={onToggleExpanded}
            >
                <span className='pv-filter-label'>
                    {filter.label}
                </span>
                <span className='pv-filter-trigger-meta'>
                    {indicators.map(({ kind, label }) => (
                        <span className='pv-filter-count' key={kind}>
                            {label}
                        </span>
                    ))}
                    <span className='pv-filter-chevron' />
                </span>
            </button>
            {canClear && (
                <button
                    type='button'
                    className='pv-filter-clear-header'
                    title={clearLabel}
                    aria-label={clearLabel}
                    onClick={onClear}
                >
                    {icon('clear', '×')}
                </button>
            )}
        </div>
    );
}
