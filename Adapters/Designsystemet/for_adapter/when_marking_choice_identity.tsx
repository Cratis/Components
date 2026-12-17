// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import 'chai/register-should.js';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, it } from 'vitest';
import { DesignsystemetCheckboxSlot, DesignsystemetRadioSlot, DesignsystemetSwitchSlot } from '../src/choice.js';

let root: Root | undefined;
let container: HTMLDivElement;

afterEach(async () => {
    await act(async () => root?.unmount());
    container?.remove();
    root = undefined;
});

const slots = [
    { name: 'Checkbox', Slot: DesignsystemetCheckboxSlot },
    { name: 'Radio', Slot: DesignsystemetRadioSlot },
    { name: 'Switch', Slot: DesignsystemetSwitchSlot },
] as const;

for (const { name, Slot } of slots) {
    describe(`when marking ${name} identity`, () => {
        const render = async () => {
            container = document.createElement('div');
            document.body.append(container);
            root = createRoot(container);
            const marker = { 'data-cratis-component': name, 'data-cratis-component-id': 'example', 'data-cratis-component-instance': 'one' };
            await act(async () => root?.render(createElement(Slot, { label: 'Example choice', name: 'example', value: 'a', ...marker } as never)));
        };

        it('should resolve the component from the label', async () => {
            await render();
            container.querySelector('label')!.closest('[data-cratis-component]')!.getAttribute('data-cratis-component')!.should.equal(name);
        });

        it('should keep the identity off the native input but on the shared wrapper', async () => {
            await render();
            const input = container.querySelector('input')!;
            input.hasAttribute('data-cratis-component').should.equal(false);
            input.closest('[data-cratis-component]')!.getAttribute('data-cratis-component-id')!.should.equal('example');
        });
    });
}
