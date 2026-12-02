// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { a_registry, unmountRegistry, type RegistryInTheDom } from './given/a_registry';

describe.each([
    ['that is registered', 'box', true, [{ x: 50, y: 60, width: 70, height: 80 }]],
    ['that is not registered', 'unknown', false, [{ x: 10, y: 20, width: 30, height: 40 }, { x: 50, y: 60, width: 70, height: 80 }]],
] as const)('when unregistering an item %s', (_description, id, isChange, expectedMinimapItems) => {
    let registry: RegistryInTheDom;
    let snapshotBefore: ReadonlyMap<string, unknown>;

    beforeEach(async () => {
        registry = await a_registry();
        await registry.register('box', { x: 10, y: 20, width: 30, height: 40 });
        await registry.register('other', { x: 50, y: 60, width: 70, height: 80 });
        snapshotBefore = registry.current().registryContextValue.getSnapshot!();
        registry.listener.mockClear();
        await registry.unregister(id);
    });

    afterEach(async () => {
        await unmountRegistry(registry);
    });

    it('should leave the remaining items in the minimap', () => registry.current().autoMinimapItems.should.deep.equal(expectedMinimapItems));
    it('should only notify the listener on a change', () => registry.listener.mock.calls.length.should.equal(isChange ? 1 : 0));
    it('should only publish a new snapshot on a change', () =>
        (registry.current().registryContextValue.getSnapshot!() !== snapshotBefore).should.equal(isChange));
});
