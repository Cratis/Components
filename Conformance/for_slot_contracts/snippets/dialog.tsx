// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useEffect, useRef, type HTMLAttributes } from 'react';
import type { CratisDialogSlotProps } from '@cratis/components/Dialogs';
import type { CratisAtomicSlotMap } from '@cratis/components/renderer';

const ExampleDialog = ({ title, pt, host }: CratisDialogSlotProps) => {
    const dialog = useRef<HTMLDialogElement>(null);
    // Opening with `showModal()` makes the dialog modal, so Escape raises `cancel`.
    useEffect(() => {
        if (dialog.current && !dialog.current.open) dialog.current.showModal();
    }, []);
    return (
        <dialog
            ref={dialog}
            {...(pt?.root as HTMLAttributes<HTMLDialogElement> | undefined)}
            aria-labelledby={`${host.id}-title`}
            data-cratis-part='root'
            data-open
            onCancel={(event) => {
                event.preventDefault();
                host.dismiss('escape');
            }}
        >
            <h2 id={`${host.id}-title`} ref={host.titleRef} data-cratis-part='title'>
                {title}
            </h2>
            <button
                type='button'
                aria-label={host.closeAriaLabel}
                data-cratis-part='close'
                onClick={() => host.dismiss('closeButton')}
            >
                {host.closeIcon}
            </button>
            {host.content}
            {host.footer}
            <div ref={host.registerOverlayContainer} />
        </dialog>
    );
};

export const atomicSlots = {
    'dialogs.dialog': { mode: 'atomic', fidelity: 'native', render: ExampleDialog },
} satisfies CratisAtomicSlotMap;
