// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act } from 'react';
import { vi } from 'vitest';
import { mountPrimitive, unmountPrimitive, type MountedPrimitive } from '../../../Common/for_Primitives/given/a_primitive_dom';
import type { CanvasItemRegistryEntry } from '../../CanvasItemRegistryEntry';
import { useCanvasItemRegistry } from '../../useCanvasItemRegistry';

/** A mounted registry with one subscribed listener. */
export interface RegistryInTheDom {
    mounted: MountedPrimitive;
    current: () => ReturnType<typeof useCanvasItemRegistry>;
    listener: ReturnType<typeof vi.fn>;
    unsubscribe: () => void;
    register: (id: string, entry: CanvasItemRegistryEntry) => Promise<void>;
    unregister: (id: string) => Promise<void>;
}

/**
 * Mounts a component that owns a registry and subscribes one listener to it.
 * @returns The mounted registry.
 */
export const a_registry = async (): Promise<RegistryInTheDom> => {
    let registry: ReturnType<typeof useCanvasItemRegistry> | undefined;
    const Probe = () => {
        registry = useCanvasItemRegistry();
        return null;
    };
    const mounted = await mountPrimitive(<Probe />);
    const current = () => registry!;
    const listener = vi.fn();
    const unsubscribe = current().registryContextValue.subscribe!(listener);

    return {
        mounted,
        current,
        listener,
        unsubscribe,
        register: async (id, entry) => act(async () => current().registryContextValue.register(id, entry)),
        unregister: async (id) => act(async () => current().registryContextValue.unregister(id)),
    };
};

/**
 * Unmounts a registry mounted with {@link a_registry}.
 * @param registry The mounted registry.
 */
export const unmountRegistry = async (registry: RegistryInTheDom) => unmountPrimitive(registry.mounted);
