// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import type { CanvasItemRegistryEntry } from '../CanvasItemRegistryEntry';
import { a_registry, unmountRegistry, type RegistryInTheDom } from './given/a_registry';

const first: CanvasItemRegistryEntry = { x: 10, y: 20, width: 30, height: 40, anonymous: false };

describe.each([
    ['the same bounds', {}, false],
    ['a new horizontal position', { x: 11 }, true],
    ['a new vertical position', { y: 21 }, true],
    ['a new width', { width: 31 }, true],
    ['a new height', { height: 41 }, true],
    ['a new anonymity', { anonymous: true }, true],
] as const)('when registering an item again with %s', (_description, change, isChange) => {
    let registry: RegistryInTheDom;
    let second: CanvasItemRegistryEntry;
    let snapshotBefore: ReadonlyMap<string, CanvasItemRegistryEntry>;

    beforeEach(async () => {
        registry = await a_registry();
        await registry.register('box', first);
        snapshotBefore = registry.current().registryContextValue.getSnapshot!();
        registry.listener.mockClear();
        second = { ...first, ...change };
        await registry.register('box', second);
    });

    afterEach(async () => {
        await unmountRegistry(registry);
    });

    it('should keep the entry that matches the bounds', () =>
        registry.current().itemRegistryRef.current.get('box')!.should.equal(isChange ? second : first));
    it('should only notify the listener on a change', () => registry.listener.mock.calls.length.should.equal(isChange ? 1 : 0));
    it('should only publish a new snapshot on a change', () =>
        (registry.current().registryContextValue.getSnapshot!() !== snapshotBefore).should.equal(isChange));
});
