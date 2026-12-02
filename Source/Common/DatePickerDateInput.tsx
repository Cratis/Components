// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useMemo } from 'react';
import { DateInput, DateSegment } from 'react-aria-components/DatePicker';
import { I18nProvider } from 'react-aria-components/I18nProvider';
import { classNames } from '../ClassNames/classNames';
import type { DatePickerInputPassThrough } from './DatePickerInput';
import {
    fieldStateAttributes,
    segmentStateAttributes,
    type DatePickerFieldState,
} from './datePickerStateAttributes';
import type { DatePickerInputPartAttributes } from './useDatePickerState';

interface DatePickerDateInputProps {
    pt: DatePickerInputPassThrough | undefined;
    inputPartAttributes: DatePickerInputPartAttributes;
    placeholder: string | undefined;
    state: DatePickerFieldState;
    isOpen: boolean;
    formatLocale: string;
    uiLocale: string;
}

const regionalSegmentLocale = (uiLocale: string, formatLocale: string) => {
    const { calendar, numberingSystem } = new Intl.DateTimeFormat(formatLocale).resolvedOptions();
    return new Intl.Locale(uiLocale, { calendar, numberingSystem }).toString();
};

/** The segmented date input, whose parts carry the picker's state as data attributes. */
export const DatePickerDateInput = ({
    pt,
    inputPartAttributes,
    placeholder,
    state,
    isOpen,
    formatLocale,
    uiLocale,
}: DatePickerDateInputProps) => {
    // Keep segment names and announcements in the UI language while parsing the regional digits/calendar.
    const segmentLocale = useMemo(() => formatLocale === uiLocale ? uiLocale : regionalSegmentLocale(uiLocale, formatLocale), [uiLocale, formatLocale]);
    return (
        <I18nProvider locale={formatLocale}>
            <DateInput
                {...inputPartAttributes}
                className={classNames('cratis-date-picker__input', pt?.input?.className)}
                style={pt?.input?.style}
                data-cratis-part='input'
                data-placeholder={placeholder}
                render={(inputProps) => <div {...inputProps} {...fieldStateAttributes(state, isOpen)} />}
            >
                {(segment) => {
                    const field = (
                        <DateSegment
                            {...pt?.segment}
                            segment={segment}
                            className={classNames('cratis-date-picker__segment', pt?.segment?.className)}
                            data-cratis-part='segment'
                            render={(segmentProps) => (
                                <span {...segmentProps} {...segmentStateAttributes(state)} />
                            )}
                        />
                    );
                    return <I18nProvider locale={segmentLocale}>{field}</I18nProvider>;
                }}
            </DateInput>
        </I18nProvider>
    );
};
