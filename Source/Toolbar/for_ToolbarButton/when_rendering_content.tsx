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
// The picker's instance attribute follows the component marker; an empty button has nothing after it.
const emptyButton = /data-cratis-component="ToolbarButton" data-cratis-component-instance="[^"]*"><\/button>/u;

describe.each([
    ['text and an icon', { text: '120%', icon: 'zoom-icon' }, [textPart, '120%'], [iconPart, titlePart]],
    ['empty text and an icon', { text: '', icon: 'zoom-icon' }, [iconPart], [textPart, titlePart]],
    ['an empty icon class and no text', { icon: '' }, [emptyButton], [iconPart, textPart, titlePart]],
    ['no icon and no text', {}, [emptyButton], [iconPart, textPart, titlePart]],
] as const)('when rendering a ToolbarButton with %s', (_description, props: Partial<ToolbarButtonProps>, present, absent) => {
    let html: string;

    beforeEach(() => {
        html = renderToStaticMarkup(<ToolbarButton title='Zoom' {...props} />);
    });

    it('should render the expected content', () => {
        present.forEach((fragment) => (typeof fragment === 'string' ? html.should.include(fragment) : html.should.match(fragment)));
    });

    it('should leave out the other content', () => {
        absent.forEach((fragment) => html.should.not.include(fragment));
    });
});

const buttonClassOf = (html: string) => {
    const match = /<button[^>]*\sclass="([^"]*)"[^>]*data-cratis-part="button"/.exec(html);
    if (!match) throw new Error('The rendered markup holds no toolbar button');
    return match[1];
};

describe('when rendering a text tile and an icon tile', () => {
    let textTileClass: string;
    let iconTileClass: string;

    beforeEach(() => {
        textTileClass = buttonClassOf(renderToStaticMarkup(<ToolbarButton title='Zoom' text='120%' icon='zoom-icon' />));
        iconTileClass = buttonClassOf(renderToStaticMarkup(<ToolbarButton title='Zoom' icon='zoom-icon' />));
    });

    it('should lay the text tile out differently from the icon tile', () => textTileClass.should.not.equal(iconTileClass));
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
