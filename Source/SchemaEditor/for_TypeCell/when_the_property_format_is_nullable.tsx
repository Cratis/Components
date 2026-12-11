// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { expect } from 'chai';
import { afterEach, describe, it } from 'vitest';
import { a_type_cell } from './given/a_type_cell';

const formats = [
    { jsonType: 'string', format: '' },
    { jsonType: 'string', format: 'date-time' },
    { jsonType: 'string', format: 'guid' },
];

describe('when viewing a nullable property', () => {
    const cell = new a_type_cell();
    afterEach(() => cell.unmount());

    it('should show the base format with a nullable indicator', async () => {
        await cell.render({ name: 'a', type: 'string', format: 'date-time?' }, { isEditMode: false, typeFormats: formats });
        expect(cell.text).to.equal('date-time?');
    });

    it('should show the declared type for a bare marker, never the raw marker alone', async () => {
        await cell.render({ name: 'a', type: 'string', format: '?' }, { isEditMode: false, typeFormats: formats });
        expect(cell.text).to.equal('string?');
    });

    it('should show a non-nullable format unchanged', async () => {
        await cell.render({ name: 'a', type: 'string', format: 'date-time' }, { isEditMode: false, typeFormats: formats });
        expect(cell.text).to.equal('date-time');
    });
});

describe('when editing a nullable property', () => {
    const cell = new a_type_cell();
    afterEach(() => cell.unmount());

    it('should select the base format option in the dropdown', async () => {
        await cell.render({ name: 'a', type: 'string', format: 'date-time?' }, { typeFormats: formats });
        expect(cell.text).to.contain('date-time');
        expect(cell.text).to.not.contain('?');
    });

    it('should keep the property nullable when its type changes', async () => {
        await cell.render({ name: 'a', type: 'string', format: 'date-time?' }, { typeFormats: formats });
        await cell.choose('Property type', 'guid');
        expect(cell.onUpdateProperty.mock.calls).to.deep.equal([['a', 'type', 'string', { format: 'guid?' }]]);
    });
});
