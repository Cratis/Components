// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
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

        expect(ref.current).to.be.instanceOf(HTMLButtonElement);
        expect(ref.current).to.equal(container?.querySelector('button'));
    });

    it('should call a callback ref with the native button', async () => {
        const received: unknown[] = [];

        await render(slotId, { ...props, ref: (value: unknown) => { received.push(value); } });

        expect(received).to.have.length(1);
        expect(received[0]).to.equal(container?.querySelector('button'));
    });
});
