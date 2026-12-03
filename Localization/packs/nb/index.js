// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import pkg from './package.json' with { type: 'json' };
import chat from './chat.json' with { type: 'json' };
import columnFilter from './columnFilter.json' with { type: 'json' };
import command from './command.json' with { type: 'json' };
import controls from './controls.json' with { type: 'json' };
import dataTable from './dataTable.json' with { type: 'json' };
import datePicker from './datePicker.json' with { type: 'json' };
import dialog from './dialog.json' with { type: 'json' };
import dropdown from './dropdown.json' with { type: 'json' };
import filter from './filter.json' with { type: 'json' };
import languageSelector from './languageSelector.json' with { type: 'json' };
import notifications from './notifications.json' with { type: 'json' };
import paginator from './paginator.json' with { type: 'json' };
import schemaEditor from './schemaEditor.json' with { type: 'json' };
import stepper from './stepper.json' with { type: 'json' };
import timeMachine from './timeMachine.json' with { type: 'json' };
import toolbar from './toolbar.json' with { type: 'json' };

const [major, minor] = pkg.version.split('.');

export const manifest = Object.freeze({
    product: '@cratis/components',
    locale: 'nb',
    catalogFormat: 'icu-mf1',
    coreRange: `~${major}.${minor}.0`,
    coverage: 'complete',
});

export default Object.freeze({
    ...chat,
    ...columnFilter,
    ...command,
    ...controls,
    ...dataTable,
    ...datePicker,
    ...dialog,
    ...dropdown,
    ...filter,
    ...languageSelector,
    ...notifications,
    ...paginator,
    ...schemaEditor,
    ...stepper,
    ...timeMachine,
    ...toolbar,
});
