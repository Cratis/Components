// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { exampleGlyphs, oneLibraryCatalog, sampleSymbols, twoLibraryCatalog } from './given/a_synthetic_catalog';
import { open, renderPicker, unmount, type PickerInTheDom } from './given/a_picker_in_the_dom';

const isShown = (selector: string) => document.body.querySelector(selector) !== null;

describe.each([
    ['one library and no icons', () => ({ libraries: [exampleGlyphs], icons: [] }), false, false, false, true],
    ['several libraries and no icons', () => ({ libraries: [exampleGlyphs, sampleSymbols], icons: [] }), true, true, false, true],
    ['one library with icons', oneLibraryCatalog, true, false, true, true],
    ['several libraries with icons', twoLibraryCatalog, true, true, true, true],
    ['one library without credits', () => ({ libraries: [sampleSymbols], icons: [] }), false, false, false, false],
] as const)('when offering filters and credits for %s', (_description, catalog, filters, libraryFilter, categoryFilter, credits) => {
    let picker: PickerInTheDom;

    beforeEach(async () => {
        picker = await renderPicker({ catalog: catalog() });
        await open(picker);
    });

    afterEach(async () => {
        await unmount(picker);
    });

    it('should only show the filters when there is something to filter', () => isShown('.cratis-icon-picker__filters').should.equal(filters));
    it('should only offer the library filter for several libraries', () => isShown('[data-cratis-part="library"]').should.equal(libraryFilter));
    it('should only offer the category filter for icons', () => isShown('[data-cratis-part="category"]').should.equal(categoryFilter));
    it('should only show the credits when a library has them', () => isShown('.cratis-icon-picker__credits').should.equal(credits));
});
