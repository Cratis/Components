// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { expect } from 'chai';
import { afterEach, describe, it } from 'vitest';
import { TagGroup } from '../TagGroup';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../for_Primitives/given/a_primitive_dom';

describe('when pasting values', () => {
    let mounted: MountedPrimitive;

    afterEach(async () => {
        await unmountPrimitive(mounted);
    });

    it.each([
        { allowDuplicates: false, expected: ['alpha', 'beta', 'gamma'] },
        { allowDuplicates: true, expected: ['alpha', 'alpha', 'beta', 'beta', 'gamma'] },
    ])('should split and trim pasted values with allowDuplicates=$allowDuplicates', async ({ allowDuplicates, expected }) => {
        const changes: string[][] = [];
        mounted = await mountPrimitive(
            <TagGroup
                value={['alpha']}
                onChange={(value) => changes.push(value)}
                aria-label='Tags'
                separators={[']', '-']}
                allowDuplicates={allowDuplicates}
            />,
        );
        const input = mounted.container.querySelector('input')!;
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'clipboardData', { value: { getData: () => ' alpha ] beta -- beta ] gamma ' } });
        await act(async () => input.dispatchEvent(event));
        expect(event.defaultPrevented).to.equal(true);
        expect(changes).to.deep.equal([expected]);
    });
});
