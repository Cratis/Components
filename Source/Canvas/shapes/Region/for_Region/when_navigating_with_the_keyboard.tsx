// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import { should } from 'chai';
import { afterEach, describe, it, vi } from 'vitest';
import { unmountPrimitive } from '../../../../Common/for_Primitives/given/a_primitive_dom';
import { mountRegion } from './given/a_region';

should();

describe('when navigating region with the keyboard', () => {
    let mounted: Awaited<ReturnType<typeof mountRegion>>;

    afterEach(async () => {
        if (mounted) await unmountPrimitive(mounted);
    });

    const press = async (key: string, options: KeyboardEventInit = {}, target: HTMLElement = mounted.element) => {
        await act(async () => { target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })); });
    };

    it('should be in the tab order', async () => {
        mounted = await mountRegion();
        mounted.element.tabIndex.should.equal(0);
    });

    it('should expose a group role named after its name', async () => {
        mounted = await mountRegion();
        mounted.element.getAttribute('role')!.should.equal('group');
        mounted.element.getAttribute('aria-label')!.should.equal('Example Region');
    });

    it('should fall back to a type label when there is nothing to name it by', async () => {
        mounted = await mountRegion({ region: { id: 'sample-region', x: 0, y: 0, width: 200, height: 160, name: '  ' } });
        mounted.element.getAttribute('aria-label')!.should.equal('Region');
    });

    it('should select on Enter and Space', async () => {
        mounted = await mountRegion();
        await press('Enter');
        await press(' ');
        vi.mocked(mounted.props.onSelect).mock.calls.should.deep.equal([['sample-region', false], ['sample-region', false]]);
    });

    it('should report additive selection when a modifier is held', async () => {
        mounted = await mountRegion();
        await press('Enter', { shiftKey: true });
        vi.mocked(mounted.props.onSelect).mock.calls.should.deep.equal([['sample-region', true]]);
    });

    it('should ignore other keys and keys pressed inside nested controls', async () => {
        mounted = await mountRegion({ selected: true });
        const nested = document.createElement('input');
        mounted.element.append(nested);
        await press('a');
        await press('Enter', {}, nested);
        vi.mocked(mounted.props.onSelect).mock.calls.should.deep.equal([]);
    });
});
