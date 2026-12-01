// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { a_registry, unmountRegistry, type RegistryInTheDom } from './given/a_registry';

describe('when registering an item', () => {
    const entry = { x: 10, y: 20, width: 30, height: 40, anonymous: true };
    let registry: RegistryInTheDom;
    let snapshotBefore: ReadonlyMap<string, unknown>;

    beforeEach(async () => {
        registry = await a_registry();
        snapshotBefore = registry.current().registryContextValue.getSnapshot!();
        await registry.register('box', entry);
    });

    afterEach(async () => {
        await unmountRegistry(registry);
    });

    it('should hold the entry in the registry', () => registry.current().itemRegistryRef.current.get('box')!.should.equal(entry));
    it('should publish a new snapshot', () => registry.current().registryContextValue.getSnapshot!().should.not.equal(snapshotBefore));
    it('should hold the entry in the snapshot', () => registry.current().registryContextValue.getSnapshot!().get('box')!.should.equal(entry));
    it('should notify the listener once', () => registry.listener.mock.calls.length.should.equal(1));
    it('should derive the minimap item from the bounds', () =>
        registry.current().autoMinimapItems.should.deep.equal([{ x: 10, y: 20, width: 30, height: 40 }]));
});
