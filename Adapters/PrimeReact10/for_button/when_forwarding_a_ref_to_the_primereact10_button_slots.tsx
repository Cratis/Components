// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import 'chai/register-should.js';
import { act, createElement, createRef, type ComponentType, type RefObject } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, it } from 'vitest';
import { primeReact10UiLibrary } from '../src/index.js';
import { withPrimeApplication } from '../given/a_prime_application.js';

type SlotId = 'common.button' | 'common.iconButton';

let root: Root | undefined;
let container: HTMLElement | undefined;

const render = async (slotId: SlotId, props: Readonly<Record<string, unknown>>) => {
    const declaration = primeReact10UiLibrary.slots[slotId];
    // SAFETY: The fixture props below are paired with the corresponding public slot contract.
    const Component = withPrimeApplication(declaration.render as unknown as ComponentType<Record<string, unknown>>);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
        root?.render(createElement(Component, props));
    });
};

afterEach(async () => {
    await act(async () => root?.unmount());
    container?.remove();
    root = undefined;
    container = undefined;
});

describe.each([
    ['common.button' as const, { label: 'Save' }],
    ['common.iconButton' as const, { icon: 'pi pi-save', 'aria-label': 'Save' }],
])('when forwarding a ref to the %s slot', (slotId, props) => {
    it('should hand over the rendered native button', async () => {
        const ref: RefObject<HTMLButtonElement | null> = createRef<HTMLButtonElement>();

        await render(slotId, { ...props, ref });

        (ref.current instanceof HTMLButtonElement).should.equal(true);
        (ref.current === container?.querySelector('button')).should.equal(true);
    });

    it('should call a callback ref with the native button', async () => {
        const received: unknown[] = [];

        await render(slotId, { ...props, ref: (value: unknown) => { received.push(value); } });

        received.should.have.length(1);
        (received[0] instanceof HTMLButtonElement).should.equal(true);
        (received[0] === container?.querySelector('button')).should.equal(true);
    });
});
