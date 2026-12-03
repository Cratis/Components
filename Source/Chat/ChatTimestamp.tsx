// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useConfiguredDateLocale } from '../configuration/useFormattingLocale';
import { useChatText } from './useChatText';
import type { RelativeTimestampLabels } from './relativeTimestamp';

export function useChatTimestamp() {
    const text = useChatText();
    const formatLocale = useConfiguredDateLocale();
    return (moment: Date, labels?: RelativeTimestampLabels): string => {
        const date = moment instanceof Date ? moment : new Date(moment);
        const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
        if (minutes < 1) return text('components.chat.justNow', labels?.justNow);
        if (minutes < 60) return text('components.chat.minutesAgo', labels?.minutesAgo, { minutes });
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return text('components.chat.hoursAgo', labels?.hoursAgo, { hours });
        return text('components.chat.timestamp', undefined, {
            date: date.toLocaleDateString(formatLocale, { month: 'short', day: 'numeric' }),
        });
    };
}

export function ChatTimestamp({ moment, labels }: { moment: Date; labels?: RelativeTimestampLabels }) {
    return useChatTimestamp()(moment, labels);
}
