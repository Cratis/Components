// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { button, buttons, press, renderToolbar, unmount, type FloatingToolbarInTheDom } from './given/a_floating_toolbar_in_the_dom';

// The default actions are copy, pin, a disabled one, yellow and delete: four buttons can take focus.
describe('when navigating by keyboard', () => {
    let rendered: FloatingToolbarInTheDom;
    const focusedAction = () => (document.activeElement as HTMLElement | null)?.getAttribute('data-action-id');

    beforeEach(async () => {
        rendered = await renderToolbar();
        button('copy').focus();
    });
    afterEach(async () => unmount(rendered));

    const cases: Array<[string, string[], string]> = [
        ['ArrowRight', ['ArrowRight'], 'pin'],
        ['ArrowRight past the disabled action', ['ArrowRight', 'ArrowRight'], 'yellow'],
        ['ArrowRight at the end', ['End', 'ArrowRight'], 'delete'],
        ['ArrowLeft at the start', ['ArrowLeft'], 'copy'],
        ['End', ['End'], 'delete'],
        ['Home after End', ['End', 'Home'], 'copy'],
        ['ArrowLeft after End', ['End', 'ArrowLeft'], 'yellow'],
    ];

    for (const [name, keys, expected] of cases) {
        it(`should focus ${expected} after ${name}`, async () => {
            for (const key of keys) await press(document.activeElement!, key);
            focusedAction()!.should.equal(expected);
        });
    }

    it('should leave exactly one button in the Tab order', () => {
        buttons().filter(candidate => candidate.tabIndex === 0).length.should.equal(1);
    });
});
