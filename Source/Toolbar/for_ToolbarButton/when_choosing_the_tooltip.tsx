// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, it, vi } from 'vitest';
import { ToolbarButton } from '../ToolbarButton';
import { ToolbarFolderContext } from '../ToolbarFolderContext';

vi.mock('../../Common/Tooltip', () => ({
    Tooltip: ({ children, content, position }: { children?: React.ReactNode; content?: React.ReactNode; position?: string }) => (
        <span className='spec-tooltip' data-content={String(content)} data-position={position}>{children}</span>
    ),
}));

const tooltipWrappedButton = '<span class="spec-tooltip" data-content="Zoom" data-position="bottom"><button';

describe('when choosing the tooltip for a ToolbarButton in tile mode', () => {
    let html: string;

    beforeEach(() => {
        html = renderToStaticMarkup(<ToolbarButton title='Zoom' icon='zoom-icon' tooltipPosition='bottom' />);
    });

    it('should wrap the button in the tooltip with the title and position', () => html.should.include(tooltipWrappedButton));
});

describe('when choosing the tooltip for a ToolbarButton in list mode', () => {
    let html: string;

    beforeEach(() => {
        html = renderToStaticMarkup(
            <ToolbarFolderContext value='list'>
                <ToolbarButton title='Zoom' icon='zoom-icon' tooltipPosition='bottom' />
            </ToolbarFolderContext>,
        );
    });

    it('should render the button without the tooltip', () => html.should.not.include('spec-tooltip'));
    it('should render the button as the outermost element', () => html.should.match(/^<button/));
});
