// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { CratisComponentsConfig, CratisComponentsMessages } from '../Common/CratisComponentsProvider';
import { englishMessages } from '../Localization/englishMessages';
import { formatComponentsMessage } from '../Localization/formatComponentsMessage';

/** The original English defaults, also used as the starting point for the opt-in pack. */
export const defaultMessages = {
    paginator: {
        navigation: englishMessages['components.paginator.navigation'],
        first: englishMessages['components.paginator.first'],
        previous: englishMessages['components.paginator.previous'],
        next: englishMessages['components.paginator.next'],
        last: englishMessages['components.paginator.last'],
        page: (page) => formatComponentsMessage(undefined, 'components.paginator.page', { page }),
        pages: englishMessages['components.paginator.pages'],
    },
    datePicker: {
        today: englishMessages['components.datePicker.today'],
        clear: englishMessages['components.datePicker.clear'],
        openCalendar: englishMessages['components.datePicker.openCalendar'],
        previousMonth: englishMessages['components.datePicker.previousMonth'],
        nextMonth: englishMessages['components.datePicker.nextMonth'],
        label: englishMessages['components.datePicker.label'],
    },
    dropdown: {
        showOptions: englishMessages['components.dropdown.showOptions'],
        clearSelection: englishMessages['components.dropdown.clearSelection'],
    },
    dialog: {
        ok: englishMessages['components.dialog.ok'],
        cancel: englishMessages['components.dialog.cancel'],
        yes: englishMessages['components.dialog.yes'],
        no: englishMessages['components.dialog.no'],
        close: englishMessages['components.dialog.close'],
    },
    stepper: {
        next: englishMessages['components.stepper.next'],
        previous: englishMessages['components.stepper.previous'],
        submit: englishMessages['components.stepper.submit'],
    },
    notifications: {
        dismiss: englishMessages['components.notifications.dismiss'],
        region: englishMessages['components.notifications.region'],
    },
    dataTable: {
        selectRow: englishMessages['components.dataTable.selectRow'],
        selectAllRows: englishMessages['components.dataTable.selectAllRows'],
        search: englishMessages['components.dataTable.search'],
        searchAriaLabel: englishMessages['components.dataTable.searchAriaLabel'],
        loading: englishMessages['components.dataTable.loading'],
        failed: englishMessages['components.dataTable.failed'],
        unauthorized: englishMessages['components.dataTable.unauthorized'],
    },
    filter: {
        label: englishMessages['components.filter.label'],
        // Leave searchAriaLabel unset: existing placeholders remain search names by default.
    },
    columnFilter: {
        matchModeAriaLabel: englishMessages['components.columnFilter.matchModeAriaLabel'],
        clear: englishMessages['components.columnFilter.clear'],
        apply: englishMessages['components.columnFilter.apply'],
        true: englishMessages['components.columnFilter.true'],
        false: englishMessages['components.columnFilter.false'],
    },
    toolbar: {
        label: englishMessages['components.toolbar.label'],
        closeDrawer: englishMessages['components.toolbar.closeDrawer'],
    },
} satisfies CratisComponentsMessages;

/** Default locale and English Components messages. */
export const cratisDefaults: CratisComponentsConfig = {
    locale: 'en-US',
    messages: defaultMessages,
};
