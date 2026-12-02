// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { CSSProperties } from 'react';
import { Tooltip } from '../Common/Tooltip';
import { IconDisplay } from '../Common/Icon';
import { useRovingTool } from '../Common/ToolbarRovingContext';
import type { FloatingToolbarAction } from './FloatingToolbarAction';

/** Props for the internal {@link FloatingToolbarButton}. */
interface FloatingToolbarButtonProps {
    action: FloatingToolbarAction;
    below: boolean;
}

/** One action of a floating toolbar: an icon or swatch button with a tooltip that takes part in the toolbar's arrow keys. */
export const FloatingToolbarButton = ({ action, below }: FloatingToolbarButtonProps) => {
    const { id, label, icon, swatch, onClick, active, danger, disabled } = action;
    const roving = useRovingTool<HTMLButtonElement>(undefined, undefined);
    const className = ['cratis-floating-toolbar__button', danger && 'cratis-floating-toolbar__button--danger'].filter(Boolean).join(' ');
    return (
        <Tooltip content={label} position={below ? 'bottom' : 'top'}>
            <button
                {...roving}
                type='button'
                aria-label={label}
                aria-pressed={active}
                disabled={disabled}
                data-action-id={id}
                className={className}
                onClick={onClick}
            >
                {swatch !== undefined
                    ? <span className='cratis-floating-toolbar__swatch' style={{ '--cratis-floating-toolbar-swatch': swatch } as CSSProperties} aria-hidden='true' />
                    : <span className='cratis-floating-toolbar__icon' aria-hidden='true'>{icon !== undefined && <IconDisplay icon={icon} />}</span>}
            </button>
        </Tooltip>
    );
};
