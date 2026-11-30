// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { act, createElement, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { CratisComponentsProvider } from '@cratis/components';
import { Button } from '@cratis/components/Common';
import type {
    unstable_SlotDeclaration,
    unstable_UiLibrary,
} from '@cratis/components/renderer';

const slotId = 'common.button';
const label = 'Conformance provider smoke';

/** The outcome of mounting a library through its public selection path. */
export interface ProviderMountResult {
    readonly passed: boolean;
    readonly message: string;
}

/**
 * Selects the library through `CratisComponentsProvider` - the public path that invokes the
 * adapter's own `Provider` - and verifies a public `Button` reaches the adapter's `common.button`
 * slot. Returns `undefined` when the library does not declare that slot, so there is nothing to
 * reach. The application wrapper and any non-secret renderer setup are kept as the application
 * would supply them.
 */
export const checkProviderMount = async (
    library: unstable_UiLibrary,
    document: Document,
    wrapper: ComponentType<{ readonly children: ReactNode }> | undefined,
    rendererSetup: Readonly<Record<string, boolean>> | undefined,
): Promise<ProviderMountResult | undefined> => {
    const declaration = library.slots[slotId] as unstable_SlotDeclaration<typeof slotId> | undefined;
    if (!declaration || declaration.fidelity === 'unsupported') return undefined;

    let reached = 0;
    const Probe = (props: Record<string, unknown>) => {
        reached += 1;
        return createElement(declaration.render as unknown as ComponentType<Record<string, unknown>>, props);
    };
    const probed = {
        ...library,
        slots: { ...library.slots, [slotId]: { ...declaration, render: Probe } },
    } as unstable_UiLibrary;

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    let result: ProviderMountResult;
    try {
        const provider = createElement(CratisComponentsProvider, {
            library: probed,
            rendererSetup,
            children: createElement(Button, { label }),
        });
        await act(async () => {
            root.render(wrapper ? createElement(wrapper, { children: provider }) : provider);
        });
        const mounted = host.textContent?.includes(label) === true;
        if (reached > 0 && mounted) {
            result = { passed: true, message: 'A public component mounts through the adapter Provider and reaches the adapter slot.' };
        } else {
            result = {
                passed: false,
                message: mounted
                    ? 'The adapter mounted, but a public component did not reach the adapter slot.'
                    : 'The adapter Provider mounted no public component content.',
            };
        }
    } catch (error) {
        result = {
            passed: false,
            message: `Selecting the library through CratisComponentsProvider failed: ${messageOf(error)}`,
        };
    }
    try {
        await act(async () => root.unmount());
    } catch (error) {
        if (result.passed) {
            result = { passed: false, message: `The adapter Provider failed while unmounting: ${messageOf(error)}` };
        }
    } finally {
        host.remove();
    }
    return result;
};

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));
