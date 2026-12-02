// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { expect } from 'chai';
import { act } from 'react';
import { describe, it } from 'vitest';
import { CratisComponentsProvider } from '../../Common/CratisComponentsProvider';
import { mountPrimitive, unmountPrimitive } from '../../Common/for_Primitives/given/a_primitive_dom';
import { useFormatting } from '../index';

const ExampleAmount = () => {
    const formatting = useFormatting();
    return <output>{formatting.formatNumber(1234.5)}</output>;
};

describe('when the provider locale changes', () => {
    it('should follow the UI locale by default and continue to use a pinned formatting locale', async () => {
        const render = (locale: string, formatLocale?: string) => (
            <CratisComponentsProvider value={{ locale, formatLocale }}>
                <ExampleAmount />
            </CratisComponentsProvider>
        );
        const mounted = await mountPrimitive(render('en-US'));
        try {
            expect(mounted.container.textContent).to.equal('1,234.5');
            await act(async () => mounted.root.render(render('nb-NO')));
            expect(mounted.container.textContent).to.equal('1\u00a0234,5');
            await act(async () => mounted.root.render(render('en-US', 'nb-NO')));
            expect(mounted.container.textContent).to.equal('1\u00a0234,5');
        } finally {
            await unmountPrimitive(mounted);
        }
    });
});
