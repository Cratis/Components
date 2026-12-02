// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useId, useMemo, type KeyboardEvent } from 'react';
import { useFormattingLocale } from '../configuration/useFormattingLocale';
import { NumberInputCommitReason } from './NumberInputCommitReason';
import type { NumberInputProps } from './NumberInputProps';
import { useControlledNumberValue } from './useControlledNumberValue';

const descriptionIds = (inputId: string, props: NumberInputProps) => {
    const { prefix, suffix, description, invalid = false, errorMessage, 'aria-describedby': ariaDescribedBy } = props;
    const prefixId = prefix !== null && prefix !== undefined ? `${inputId}-prefix` : undefined;
    const suffixId = suffix !== null && suffix !== undefined ? `${inputId}-suffix` : undefined;
    const descriptionId = description !== null && description !== undefined ? `${inputId}-description` : undefined;
    const errorId = invalid && errorMessage !== null && errorMessage !== undefined ? `${inputId}-error` : undefined;
    const describedBy = [ariaDescribedBy, prefixId, suffixId, descriptionId, errorId].filter(Boolean).join(' ') || undefined;
    return { prefixId, suffixId, descriptionId, errorId, describedBy };
};

export const useNumberInputState = (props: NumberInputProps) => {
    const generatedId = useId();
    const { locale, formatLocale, id, useGrouping = true, minimumFractionDigits, maximumFractionDigits, onCommit } = props;
    const { uiLocale: providerLocale, formatLocale: resolvedLocale, separatesFormatting } = useFormattingLocale(formatLocale, locale);
    const inputId = id ?? `cratis-number-input-${generatedId}`;
    const formatOptions = useMemo(
        () => ({ useGrouping, minimumFractionDigits, maximumFractionDigits }),
        [useGrouping, minimumFractionDigits, maximumFractionDigits],
    );
    const resolvedMaximumFractionDigits = useMemo(
        () => new Intl.NumberFormat(resolvedLocale, formatOptions).resolvedOptions().maximumFractionDigits ?? 3,
        [resolvedLocale, formatOptions],
    );
    const controlled = useControlledNumberValue(props, resolvedMaximumFractionDigits);
    const displayedFormatOptions = controlled.normalizationPending
        ? { useGrouping, minimumFractionDigits: 0, maximumFractionDigits: 20 }
        : formatOptions;
    const scheduleCommit = (reason: NumberInputCommitReason) => {
        queueMicrotask(() => onCommit?.(controlled.latestValue.current, reason));
    };
    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Enter') scheduleCommit(NumberInputCommitReason.Enter);
        else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') scheduleCommit(NumberInputCommitReason.Step);
    };
    return {
        ...controlled,
        ...descriptionIds(inputId, props),
        inputId,
        resolvedLocale,
        providerLocale,
        separatesFormatting,
        displayedFormatOptions,
        scheduleCommit,
        handleKeyDown,
    };
};
