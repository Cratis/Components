// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { expect } from 'chai';
import { act } from 'react';
import { afterEach, describe, it } from 'vitest';
import { unmountPrimitive } from '../for_Primitives/given/a_primitive_dom';
import { focusComboBox, mountComboBox, pressComboBoxKey, typeIntoComboBox, type MountedComboBox } from './given/a_combobox';

const options = [{ key: 'example-project', label: 'Example Project' }];
const freeText = 'Sample Project';

function blurComboBox(mounted: MountedComboBox) {
    return act(async () => mounted.input.blur());
}

describe('when typing free text', () => {
    let mounted: MountedComboBox | undefined;

    afterEach(async () => {
        if (mounted) await unmountPrimitive(mounted);
        mounted = undefined;
    });

    it.each([
        { allowFreeText: true, expectedText: freeText, expectedValue: freeText },
        { allowFreeText: undefined, expectedText: '', expectedValue: null },
    ])('should commit on blur only when allowFreeText is enabled ($allowFreeText)', async ({ allowFreeText, expectedText, expectedValue }) => {
        mounted = await mountComboBox({ 'aria-label': 'Project', options, allowFreeText });
        await focusComboBox(mounted);
        await typeIntoComboBox(mounted, freeText);
        expect(mounted.changes).to.deep.equal([]);

        await blurComboBox(mounted);

        expect(mounted.changes).to.deep.equal([expectedValue]);
        expect(mounted.input.value).to.equal(expectedText);
    });

    it.each([
        { text: 'Example Project', expectedValue: 'example-project' },
        { text: '', expectedValue: null },
    ])('should commit $expectedValue when the input is $text', async ({ text, expectedValue }) => {
        mounted = await mountComboBox({ 'aria-label': 'Project', options, allowFreeText: true, initialValue: freeText });
        expect(mounted.input.value).to.equal(freeText);
        await focusComboBox(mounted);
        await typeIntoComboBox(mounted, text);

        await blurComboBox(mounted);

        expect(mounted.changes).to.deep.equal([expectedValue]);
        expect(mounted.input.value).to.equal(text);
    });

    it('should commit on Enter and restore the last committed text on Escape', async () => {
        mounted = await mountComboBox({ 'aria-label': 'Project', options, allowFreeText: true, initialValue: 'example-project' });
        await focusComboBox(mounted);
        await typeIntoComboBox(mounted, freeText);
        expect(mounted.input.getAttribute('role')).to.equal('combobox');
        expect(mounted.input.getAttribute('aria-expanded')).to.equal('true');

        await pressComboBoxKey(mounted, 'Enter');
        expect(mounted.changes).to.deep.equal([freeText]);
        expect(mounted.input.getAttribute('aria-expanded')).to.equal('false');

        await typeIntoComboBox(mounted, 'Demo Project');
        await pressComboBoxKey(mounted, 'Escape');
        expect(mounted.input.value).to.equal(freeText);
        expect(mounted.input.getAttribute('aria-expanded')).to.equal('false');
        expect(mounted.changes).to.deep.equal([freeText]);

        await typeIntoComboBox(mounted, 'Demo Project');
        expect(mounted.input.getAttribute('aria-expanded')).to.equal('true');
    });

    it('should submit only the committed value in a named form field', async () => {
        mounted = await mountComboBox({ 'aria-label': 'Project', name: 'project', options, allowFreeText: true, initialValue: 'example-project' });
        const form = document.createElement('form');
        mounted.container.before(form);
        form.append(mounted.container);
        try {
            await focusComboBox(mounted);
            await typeIntoComboBox(mounted, freeText);
            expect(new FormData(form).getAll('project')).to.deep.equal(['example-project']);

            await blurComboBox(mounted);

            expect(new FormData(form).getAll('project')).to.deep.equal([freeText]);
        } finally {
            form.remove();
        }
    });

    it('should select a highlighted option on Enter even when free text is allowed', async () => {
        mounted = await mountComboBox({ 'aria-label': 'Project', options, allowFreeText: true });
        await focusComboBox(mounted);
        await typeIntoComboBox(mounted, 'Example');
        await pressComboBoxKey(mounted, 'ArrowDown');

        await pressComboBoxKey(mounted, 'Enter');

        expect(mounted.changes).to.deep.equal(['example-project']);
        expect(mounted.input.value).to.equal('Example Project');
    });
});
