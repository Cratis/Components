// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { MarkdownFormat } from '../MarkdownFormat';
import { a_toolbar_in_the_dom } from './given/a_toolbar_in_the_dom';

describe('when pressing a button', () => {
    let context: a_toolbar_in_the_dom;
    let mouseDown: MouseEvent;

    beforeEach(async () => {
        context = new a_toolbar_in_the_dom();
        await context.mount();
        mouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        await act(async () => {
            context.buttons[2].dispatchEvent(mouseDown);
            context.buttons[2].click();
        });
    });

    afterEach(async () => context.unmount());

    it('should keep focus where it was', () => mouseDown.defaultPrevented.should.be.true);
    it('should apply its format', () => context.applied.should.deep.equal([MarkdownFormat.Quote]));
});
