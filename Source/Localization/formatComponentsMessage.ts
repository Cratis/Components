// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ComponentsCatalog, ComponentsMessageArguments } from './ComponentsCatalog';
import { englishMessages } from './englishMessages';

export type ComponentsMessageId = keyof typeof englishMessages;

export const englishValidationAnnouncement = (count: number, firstMessage: string): string =>
    count === 1 ? `There is 1 problem. ${firstMessage}` : `There are ${count} problems. First: ${firstMessage}`;

export function formatComponentsMessage(
    catalog: ComponentsCatalog | undefined,
    id: ComponentsMessageId,
    values?: ComponentsMessageArguments,
): string {
    const message = catalog?.t(id, values);
    if (message !== undefined) return message;

    const template = englishMessages[id];
    if (!values) return template;

    if (id === 'components.command.validationAnnouncement') {
        return englishValidationAnnouncement(Number(values.count), String(values.firstMessage));
    }

    return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
        Object.hasOwn(values, name) ? String(values[name]) : placeholder,
    );
}
