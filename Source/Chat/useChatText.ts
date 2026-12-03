// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import type { ComponentsMessageArguments } from '../Localization/ComponentsCatalog';
import { formatComponentsMessage, type ComponentsMessageId } from '../Localization/formatComponentsMessage';

type ChatMessageId = Extract<ComponentsMessageId, `components.chat.${string}`>;

export type ChatText = (
    id: ChatMessageId,
    override?: string,
    values?: ComponentsMessageArguments,
) => string;

/** Keeps the explicit label API's simple placeholders separate from the catalog's ICU templates. */
export const useChatText = (): ChatText => {
    const { catalog } = useCratisComponentsConfig();
    return (id, override, values) => {
        if (override === undefined) return formatComponentsMessage(catalog, id, values);
        return Object.entries(values ?? {}).reduce(
            (label, [name, value]) => label.replace(`{${name}}`, String(value)),
            override,
        );
    };
};
