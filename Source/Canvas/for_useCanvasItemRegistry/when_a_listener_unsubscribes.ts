// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { a_registry, unmountRegistry, type RegistryInTheDom } from './given/a_registry';

describe('when a listener unsubscribes', () => {
    let registry: RegistryInTheDom;

    beforeEach(async () => {
        registry = await a_registry();
        await registry.register('box', { x: 10, y: 20, width: 30, height: 40 });
        registry.unsubscribe();
        await registry.register('other', { x: 50, y: 60, width: 70, height: 80 });
    });

    afterEach(async () => {
        await unmountRegistry(registry);
    });

    it('should only have been notified while subscribed', () => registry.listener.mock.calls.length.should.equal(1));
});
