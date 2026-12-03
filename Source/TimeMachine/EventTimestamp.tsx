// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import { useFormattingLocale } from '../configuration/useFormattingLocale';
import { formatComponentsMessage } from '../Localization/formatComponentsMessage';

export function EventTimestamp({ date }: { date: Date }) {
    const { catalog } = useCratisComponentsConfig();
    const { formatLocale } = useFormattingLocale();
    return formatComponentsMessage(catalog, 'components.timeMachine.eventTimestamp', { date: date.toLocaleString(formatLocale) });
}
