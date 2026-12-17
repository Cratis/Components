// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, it } from 'vitest';
import { DesignsystemetNumberInputSlot } from '../src/fields.js';

let root: Root | undefined;
let container: HTMLDivElement;

const render = async (pt?: object) => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root?.render(createElement(DesignsystemetNumberInputSlot, { value: 1, pt } as never)));
    return container.querySelector('input')!;
};

afterEach(async () => {
    await act(async () => root?.unmount());
    container?.remove();
    root = undefined;
});

describe('when marking number input parts', () => {
    it('should mark a standalone number input as root', async () => {
        expect((await render()).getAttribute('data-cratis-part')).to.equal('root');
    });

    it('should keep the input marker a field bridge supplies on the root part', async () => {
        expect((await render({ root: { 'data-cratis-part': 'input' } })).getAttribute('data-cratis-part')).to.equal('input');
    });
});
