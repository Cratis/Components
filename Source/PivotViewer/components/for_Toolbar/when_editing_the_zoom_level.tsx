// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { a_toolbar, typeInto, unmountToolbar, type ToolbarInTheDom } from './given/a_toolbar';

const zoomInput = (toolbar: ToolbarInTheDom) => toolbar.find<HTMLInputElement>('.pv-zoom-level-input');

const startEditing = async (toolbar: ToolbarInTheDom) => {
    await act(async () => toolbar.find('.pv-zoom-level')!.click());
};

describe('when starting to edit the zoom level', () => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar({ zoomLevel: 1.456 });
        await startEditing(toolbar);
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should replace the level with a field', () => (toolbar.find('.pv-zoom-level') === null).should.be.true);
    it('should fill the field with the rounded percentage', () => zoomInput(toolbar)!.value.should.equal('146'));
    it('should focus the field', () => (document.activeElement === zoomInput(toolbar)).should.be.true);
});

describe.each([
    ['digits', '80', '80'],
    ['nothing', '', ''],
    ['letters', '8a', '146'],
    ['a decimal point', '8.5', '146'],
    ['a sign', '-8', '146'],
] as const)('when typing %s into the zoom level field', (_description, typed, expectedValue) => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar({ zoomLevel: 1.456 });
        await startEditing(toolbar);
        await typeInto(zoomInput(toolbar)!, typed);
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should only accept digits', () => zoomInput(toolbar)!.value.should.equal(expectedValue));
});

const press = (key: string) => (input: HTMLInputElement) => input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
const leave = (input: HTMLInputElement) => input.blur();

describe.each([
    ['a percentage committed with Enter', '200', press('Enter'), [[2]], false],
    ['a percentage committed by leaving the field', '80', leave, [[0.8]], false],
    ['a percentage below the minimum', '5', press('Enter'), [[0.1]], false],
    ['a percentage above the maximum', '400', press('Enter'), [[3]], false],
    ['an empty field', '', press('Enter'), [], false],
    ['a percentage abandoned with Escape', '200', press('Escape'), [], false],
    ['another key', '200', press('Tab'), [], true],
] as const)('when finishing the zoom level edit with %s', (_description, typed, finish, expectedChanges, stillEditing) => {
    let toolbar: ToolbarInTheDom;

    beforeEach(async () => {
        toolbar = await a_toolbar();
        await startEditing(toolbar);
        await typeInto(zoomInput(toolbar)!, typed);
        const input = zoomInput(toolbar)!;
        await act(async () => {
            finish(input);
        });
    });

    afterEach(async () => {
        await unmountToolbar(toolbar);
    });

    it('should change the zoom only for a typed percentage, clamped to the zoom range', () =>
        (toolbar.props.onZoomChange as unknown as { mock: { calls: unknown[] } }).mock.calls.should.deep.equal(expectedChanges));
    it('should only stop editing when the edit is finished', () => (zoomInput(toolbar) !== null).should.equal(stillEditing));
});
