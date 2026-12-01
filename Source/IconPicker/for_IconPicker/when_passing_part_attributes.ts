// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { twoLibraryCatalog } from './given/a_synthetic_catalog';
import { open, renderPicker, unmount, type PickerInTheDom } from './given/a_picker_in_the_dom';

describe.each([
    ['dialog', 'cratis-icon-picker__dialog'],
    ['title', 'cratis-icon-picker__title'],
    ['close', 'cratis-icon-picker__close'],
    ['summary', 'cratis-icon-picker__summary'],
    ['attribution', 'cratis-icon-picker__attribution'],
] as const)('when passing part attributes to the %s', (part, ownClass) => {
    let picker: PickerInTheDom;
    let element: Element;

    beforeEach(async () => {
        picker = await renderPicker({ catalog: twoLibraryCatalog(), pt: { [part]: { className: 'caller-class', 'data-caller': 'passed' } } });
        await open(picker);
        element = document.body.querySelector(`[data-cratis-part="${part}"]`)!;
    });

    afterEach(async () => {
        await unmount(picker);
    });

    it('should keep its own class', () => element.classList.contains(ownClass).should.be.true);
    it('should add the caller class', () => element.classList.contains('caller-class').should.be.true);
    it('should pass the other attributes through', () => element.getAttribute('data-caller')!.should.equal('passed'));
});
