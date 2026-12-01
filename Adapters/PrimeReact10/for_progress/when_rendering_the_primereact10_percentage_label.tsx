// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { primeReact10UiLibrary } from '../src/index.js';
import { withPrimeApplication } from '../given/a_prime_application.js';

// SAFETY: The fixture props are paired with the public slot contract.
const Slot = withPrimeApplication(primeReact10UiLibrary.slots['common.progress'].render as unknown as ComponentType<Record<string, unknown>>);

describe('when rendering the PrimeReact 10 progress percentage label', () => {
    it('should hide the visible percentage from assistive technology because the value is already exposed', () => {
        const container = document.createElement('div');
        container.innerHTML = renderToStaticMarkup(createElement(Slot, { value: 30 }));
        const label = container.querySelector('[data-cratis-part="label"]');
        expect(label?.textContent).toBe('30%');
        expect(label?.getAttribute('aria-hidden')).toBe('true');
    });
});
