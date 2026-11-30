// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { expect } from 'chai';
import { afterEach, describe, it } from 'vitest';
import { TagGroup } from '../TagGroup';
import { mountPrimitive, setNativeValue, unmountPrimitive, type MountedPrimitive } from '../for_Primitives/given/a_primitive_dom';

describe('when editing is toggled', () => {
    let mounted: MountedPrimitive;

    afterEach(async () => {
        await unmountPrimitive(mounted);
    });

    it('should retain the draft and commit it when the entry loses focus', async () => {
        const changes: string[][] = [];
        const render = (editable: boolean) => (
            <TagGroup value={[]} onChange={(value) => changes.push(value)} aria-label='Tags' editable={editable} />
        );
        const entry = () => mounted.container.querySelector('input');
        mounted = await mountPrimitive(render(true));
        await setNativeValue(entry()!, ' beta ');

        await act(async () => mounted.root.render(render(false)));
        expect(entry()).to.equal(null);
        await act(async () => mounted.root.render(render(true)));
        expect(entry()?.value).to.equal(' beta ');

        await act(async () => {
            entry()!.focus();
            entry()!.blur();
        });
        expect(changes).to.deep.equal([['beta']]);
        expect(entry()?.value).to.equal('');
    });
});
