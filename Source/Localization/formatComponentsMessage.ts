// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { IntlMessageFormat } from 'intl-messageformat';
import type { ComponentsCatalog, ComponentsMessageArguments } from './ComponentsCatalog';
import { englishMessages } from './englishMessages';

export type ComponentsMessageId = keyof typeof englishMessages;

const englishFormatters = new Map<ComponentsMessageId, IntlMessageFormat>();

export function formatComponentsMessage(
    catalog: ComponentsCatalog | undefined,
    id: ComponentsMessageId,
    values?: ComponentsMessageArguments,
): string {
    const message = catalog?.t(id, values);
    if (message !== undefined) return message;

    const template = englishMessages[id];
    if (!values) return template;

    let formatter = englishFormatters.get(id);
    if (!formatter) {
        formatter = new IntlMessageFormat(template, 'en', undefined, { ignoreTag: true });
        englishFormatters.set(id, formatter);
    }
    return formatter.format(values).toString();
}
