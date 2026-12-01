// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createRef } from 'react';
import { TextAreaImplementation } from '../../TextAreaImplementation';
import type { TextAreaProps } from '../../TextArea';
import {
    mountPrimitive,
    setNativeValue,
    unmountPrimitive,
    type MountedPrimitive,
} from '../../for_Primitives/given/a_primitive_dom';

/** Mounts the native {@link TextAreaImplementation} slot and exposes the rendered textarea element. */
export class a_text_area_implementation {
    ref = createRef<HTMLTextAreaElement>();
    private mounted: MountedPrimitive | null = null;

    async render(props: TextAreaProps = {}) {
        this.mounted = await mountPrimitive(<TextAreaImplementation ref={this.ref} {...props} />);
    }

    get textArea() {
        return this.mounted!.container.querySelector('textarea')!;
    }

    attribute(name: string) {
        return this.textArea.getAttribute(name);
    }

    async typeValue(value: string) {
        await setNativeValue(this.textArea, value);
    }

    async unmount() {
        if (this.mounted) {
            await unmountPrimitive(this.mounted);
            this.mounted = null;
        }
    }
}
