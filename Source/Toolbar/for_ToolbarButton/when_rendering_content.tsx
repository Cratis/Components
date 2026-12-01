// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, it, vi } from 'vitest';
import { ToolbarButton, type ToolbarButtonProps } from '../ToolbarButton';
import { ToolbarFolderContext } from '../ToolbarFolderContext';

vi.mock('../../Common/Tooltip', () => ({
    Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

const iconPart = 'data-cratis-part="icon"';
const textPart = 'class="toolbar-button__text';
const titlePart = 'class="toolbar-button__label';
const textTileLayout = 'cratis:min-w-[4rem]';
const iconTileLayout = 'cratis:w-10 cratis:h-10';
const emptyButton = 'data-cratis-component="ToolbarButton"></button>';

describe.each([
    ['text and an icon', { text: '120%', icon: 'zoom-icon' }, [textPart, '120%', textTileLayout], [iconPart, titlePart, iconTileLayout]],
    ['empty text and an icon', { text: '', icon: 'zoom-icon' }, [iconPart, iconTileLayout], [textPart, titlePart, textTileLayout]],
    ['an empty icon class and no text', { icon: '' }, [iconTileLayout, emptyButton], [iconPart, textPart, titlePart, textTileLayout]],
    ['no icon and no text', {}, [iconTileLayout, emptyButton], [iconPart, textPart, titlePart, textTileLayout]],
] as const)('when rendering a ToolbarButton with %s', (_description, props: Partial<ToolbarButtonProps>, present, absent) => {
    let html: string;

    beforeEach(() => {
        html = renderToStaticMarkup(<ToolbarButton title='Zoom' {...props} />);
    });

    it('should render the expected content', () => {
        present.forEach((fragment) => html.should.include(fragment));
    });

    it('should leave out the other content', () => {
        absent.forEach((fragment) => html.should.not.include(fragment));
    });
});

describe('when rendering a ToolbarButton with text in list mode', () => {
    let html: string;

    beforeEach(() => {
        html = renderToStaticMarkup(
            <ToolbarFolderContext value='list'>
                <ToolbarButton title='Zoom' text='120%' icon='zoom-icon' className='custom' pt={{ root: { className: 'root-part' }, label: { className: 'label-part' } }} />
            </ToolbarFolderContext>,
        );
    });

    it('should render the icon', () => html.should.include(iconPart));
    it('should render the title as the label', () => html.should.include('class="toolbar-button__label label-part" data-cratis-part="label">Zoom</span>'));
    it('should not render the text', () => html.should.not.include('120%'));
    it('should lay the button out as a list row', () => html.should.include('toolbar-button--list'));
    it('should keep the caller classes', () => html.should.include('root-part custom"'));
});
