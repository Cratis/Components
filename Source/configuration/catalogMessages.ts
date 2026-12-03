// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { CratisComponentsMessages } from '../Common/CratisComponentsProvider';
import type { ComponentsCatalog } from '../Localization/ComponentsCatalog';
import { englishMessages } from '../Localization/englishMessages';
import { formatComponentsMessage, type ComponentsMessageId } from '../Localization/formatComponentsMessage';

const templateIds = new Set<string>([
    'components.paginator.page',
    'components.paginator.range',
    'components.columnFilter.filterTriggerAriaLabel',
    'components.columnFilter.valueAriaLabel',
    'components.columnFilter.matchModeLabel',
    'components.command.validationAnnouncement',
    'components.controls.removeItem',
    'components.filter.dateRangeValue',
]);

const extraWidgetGroups = new Set(['chat', 'schemaEditor', 'timeMachine']);

/** Resolves provider message groups, keeping parameterized messages callable by the existing widgets. */
export function catalogMessages(catalog: ComponentsCatalog | undefined): CratisComponentsMessages {
    const groups: Record<string, Record<string, string>> = {};
    for (const [key, english] of Object.entries(englishMessages)) {
        const [, group, leaf] = key.split('.');
        if (templateIds.has(key) || extraWidgetGroups.has(group)) continue;
        (groups[group] ??= {})[leaf] = catalog?.t(key) ?? english;
    }

    // A catalog may override the name, but built-in packs leave names to the input's placeholder.
    const searchAriaLabel = catalog?.t('components.filter.searchAriaLabel');
    if (searchAriaLabel !== undefined) groups.filter.searchAriaLabel = searchAriaLabel;

    const text = (key: ComponentsMessageId, values: NonNullable<Parameters<ComponentsCatalog['t']>[1]>) =>
        formatComponentsMessage(catalog, key, values);

    return {
        ...groups,
        paginator: {
            ...groups.paginator,
            page: (page) => text('components.paginator.page', { page }),
            range: (start, end, total) => text('components.paginator.range', { start, end, total }),
        },
        columnFilter: {
            ...groups.columnFilter,
            filterTriggerAriaLabel: (field) => text('components.columnFilter.filterTriggerAriaLabel', { field }),
            valueAriaLabel: (field) => text('components.columnFilter.valueAriaLabel', { field }),
            matchModeLabel: (mode, defaultLabel) => text('components.columnFilter.matchModeLabel', { mode, defaultLabel }),
        },
        command: {
            ...groups.command,
            validationAnnouncement: (count, firstMessage) => text('components.command.validationAnnouncement', { count, firstMessage }),
        },
        controls: {
            ...groups.controls,
            removeItem: (item) => text('components.controls.removeItem', { item }),
        },
    };
}
