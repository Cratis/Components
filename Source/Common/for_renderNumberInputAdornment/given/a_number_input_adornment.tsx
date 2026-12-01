// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { NumberInputProps } from '../../NumberInputProps';
import { renderNumberInputPrefix, renderNumberInputSuffix } from '../../renderNumberInputAdornment';
import {
    mountPrimitive,
    unmountPrimitive,
    type MountedPrimitive,
} from '../../for_Primitives/given/a_primitive_dom';

export type Adornment = 'prefix' | 'suffix';

const renderers = {
    prefix: renderNumberInputPrefix,
    suffix: renderNumberInputSuffix,
};

/** Mounts a number-input prefix or suffix adornment and exposes the rendered element. */
export class a_number_input_adornment {
    private mounted: MountedPrimitive | null = null;

    async render(adornment: Adornment, id: string | undefined, props: Partial<NumberInputProps> = {}) {
        const render = renderers[adornment];
        this.mounted = await mountPrimitive(<>{render(id, props as NumberInputProps)}</>);
    }

    get container() {
        return this.mounted!.container;
    }

    get element() {
        return this.container.querySelector('span')!;
    }

    attribute(name: string) {
        return this.element.getAttribute(name);
    }

    async unmount() {
        if (this.mounted) {
            await unmountPrimitive(this.mounted);
            this.mounted = null;
        }
    }
}
