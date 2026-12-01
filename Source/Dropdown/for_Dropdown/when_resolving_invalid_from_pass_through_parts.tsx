// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { Dropdown, type DropdownProps } from '../Dropdown';

type InvalidToken = NonNullable<NonNullable<DropdownProps['pt']>['input']>['aria-invalid'];

const options = [{ label: 'One', value: 'one' }];

let container: HTMLDivElement;
let root: Root;

const invalidOn = async (props: Partial<DropdownProps>) => {
    await act(async () => {
        root.render(
            <CratisComponentsProvider>
                <Dropdown options={options} aria-label='Sample choice' {...props} />
            </CratisComponentsProvider>,
        );
    });
    return container.querySelector<HTMLElement>('[data-cratis-part="trigger"]')!.getAttribute('aria-invalid');
};

beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

describe('when resolving invalid from pass-through parts', () => {
    const invalidTokens: InvalidToken[] = [true, 'true', 'grammar', 'spelling'];
    const validTokens: InvalidToken[] = [false, 'false', undefined];

    for (const token of invalidTokens) {
        it(`should report invalid for the input token ${String(token)}`, async () => (await invalidOn({ pt: { input: { 'aria-invalid': token } } }))!.should.equal('true'));
        it(`should report invalid for the select token ${String(token)}`, async () => (await invalidOn({ pt: { select: { 'aria-invalid': token } } }))!.should.equal('true'));
    }

    for (const token of validTokens) {
        it(`should not report invalid for the input token ${String(token)}`, async () => ((await invalidOn({ pt: { input: { 'aria-invalid': token } } })) === null).should.be.true);
    }

    it('should prefer the input token over the select token', async () =>
        ((await invalidOn({ pt: { input: { 'aria-invalid': 'false' }, select: { 'aria-invalid': 'true' } } })) === null).should.be.true);

    it('should let the invalid prop win over the parts', async () =>
        ((await invalidOn({ invalid: false, pt: { input: { 'aria-invalid': 'true' } } })) === null).should.be.true);

    it('should let the legacy invalid alias win over the parts', async () =>
        ((await invalidOn({ ariaInvalid: false, pt: { input: { 'aria-invalid': 'true' } } })) === null).should.be.true);
});
