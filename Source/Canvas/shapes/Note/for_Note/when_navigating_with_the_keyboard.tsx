// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import { should } from 'chai';
import { afterEach, describe, it, vi } from 'vitest';
import { unmountPrimitive } from '../../../../Common/for_Primitives/given/a_primitive_dom';
import { mountNote } from './given/a_note';

should();

describe('when navigating note with the keyboard', () => {
    let mounted: Awaited<ReturnType<typeof mountNote>>;

    afterEach(async () => {
        if (mounted) await unmountPrimitive(mounted);
    });

    const press = async (key: string, options: KeyboardEventInit = {}, target: HTMLElement = mounted.element) => {
        await act(async () => { target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })); });
    };

    it('should be in the tab order', async () => {
        mounted = await mountNote();
        mounted.element.tabIndex.should.equal(0);
    });

    it('should expose a group role named after its text', async () => {
        mounted = await mountNote();
        mounted.element.getAttribute('role')!.should.equal('group');
        mounted.element.getAttribute('aria-label')!.should.equal('Sample note');
    });

    it('should fall back to a type label when there is nothing to name it by', async () => {
        mounted = await mountNote({ note: { id: 'sample-note', x: 0, y: 0, width: 200, height: 160, text: '' } });
        mounted.element.getAttribute('aria-label')!.should.equal('Note');
    });

    it('should select on Enter and Space', async () => {
        mounted = await mountNote();
        await press('Enter');
        await press(' ');
        vi.mocked(mounted.props.onSelect).mock.calls.should.deep.equal([['sample-note', false], ['sample-note', false]]);
    });

    it('should report additive selection when a modifier is held', async () => {
        mounted = await mountNote();
        await press('Enter', { shiftKey: true });
        vi.mocked(mounted.props.onSelect).mock.calls.should.deep.equal([['sample-note', true]]);
    });

    it('should ignore other keys and keys pressed inside nested controls', async () => {
        mounted = await mountNote({ selected: true });
        const nested = document.createElement('input');
        mounted.element.append(nested);
        await press('a');
        await press('Enter', {}, nested);
        vi.mocked(mounted.props.onSelect).mock.calls.should.deep.equal([]);
    });
});
