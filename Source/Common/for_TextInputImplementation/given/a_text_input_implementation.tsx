// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createRef } from 'react';
import { TextInputImplementation } from '../../TextInputImplementation';
import type { TextInputProps } from '../../TextInput';
import {
    mountPrimitive,
    setNativeValue,
    unmountPrimitive,
    type MountedPrimitive,
} from '../../for_Primitives/given/a_primitive_dom';

/** Mounts the native {@link TextInputImplementation} slot and exposes the rendered input element. */
export class a_text_input_implementation {
    ref = createRef<HTMLInputElement>();
    private mounted: MountedPrimitive | null = null;

    async render(props: TextInputProps = {}) {
        this.mounted = await mountPrimitive(<TextInputImplementation ref={this.ref} {...props} />);
    }

    get input() {
        return this.mounted!.container.querySelector('input')!;
    }

    attribute(name: string) {
        return this.input.getAttribute(name);
    }

    async typeValue(value: string) {
        await setNativeValue(this.input, value);
    }

    async unmount() {
        if (this.mounted) {
            await unmountPrimitive(this.mounted);
            this.mounted = null;
        }
    }
}
