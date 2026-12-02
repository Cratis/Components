// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import type { HTMLAttributes } from 'react';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { an_open_option_list, type OptionListKind } from './given/an_open_option_list';

let context: an_open_option_list;

beforeEach(() => {
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class {
        observe() { return undefined; }
        unobserve() { return undefined; }
        disconnect() { return undefined; }
    };
    context = new an_open_option_list();
});
afterEach(() => context.unmount());

const kinds: OptionListKind[] = ['combo box', 'select'];
const partWith = (attributes: Record<string, unknown>) => attributes as HTMLAttributes<HTMLDivElement>;

describe.each(kinds)('when rendering an open %s option list without parts', (kind) => {
    beforeEach(() => context.render(kind, { isSelected: (key) => key === 'three' }, 'three'));

    it('should mark the popover open with only its own class name and the z-index', () => {
        context.popover.getAttribute('data-open')!.should.equal('true');
        context.popover.getAttribute('class')!.should.equal('cratis-dropdown__popover');
        context.popover.style.zIndex.should.equal('1100');
    });

    it('should mark the listbox open with only its own class name', () => {
        context.listbox.getAttribute('data-open')!.should.equal('true');
        context.listbox.getAttribute('class')!.should.equal('cratis-dropdown__listbox');
    });

    it('should render every option in order as an option part', () => {
        context.options.map((option) => option.textContent).should.deep.equal(['One', 'Two', 'Three']);
        context.options.map((option) => option.dataset.cratisPart).should.deep.equal(['option', 'option', 'option']);
        context.options.map((option) => option.getAttribute('class')).should.deep.equal([
            'cratis-dropdown__option',
            'cratis-dropdown__option',
            'cratis-dropdown__option',
        ]);
    });

    it('should disable only the disabled option', () => {
        context.options.map((option) => option.getAttribute('aria-disabled')).should.deep.equal([null, 'true', null]);
        context.options.map((option) => option.getAttribute('data-disabled')).should.deep.equal([null, 'true', null]);
    });

    it('should expose the selected state only on the selected option', () => {
        context.options.map((option) => option.getAttribute('data-selected')).should.deep.equal([null, null, 'true']);
    });
});

describe.each(kinds)('when rendering an open %s option list with parts and a panel class name', (kind) => {
    beforeEach(() => context.render(kind, {
        panelClassName: 'panel-class',
        pt: {
            popover: partWith({ className: 'popover-class', style: { color: 'red' }, 'data-contract': 'popover' }),
            listbox: partWith({ className: 'listbox-class', 'data-contract': 'listbox' }),
            option: partWith({ className: 'option-class', 'data-contract': 'option' }),
        },
    }));

    it('should combine the popover, part and panel class names in order', () => {
        context.popover.getAttribute('class')!.split(' ').should.deep.equal([
            'cratis-dropdown__popover',
            'popover-class',
            'panel-class',
        ]);
    });

    it('should merge the part style with the z-index', () => {
        context.popover.style.color.should.equal('red');
        context.popover.style.zIndex.should.equal('1100');
    });

    it('should append the listbox part class name', () => {
        context.listbox.getAttribute('class')!.split(' ').should.deep.equal(['cratis-dropdown__listbox', 'listbox-class']);
    });

    it('should append the option part class name to every option', () => {
        context.options.forEach((option) => {
            option.getAttribute('class')!.split(' ').should.deep.equal(['cratis-dropdown__option', 'option-class']);
        });
    });

    it('should apply the part data attributes', () => {
        context.popover.getAttribute('data-contract')!.should.equal('popover');
        context.listbox.getAttribute('data-contract')!.should.equal('listbox');
        context.options.map((option) => option.getAttribute('data-contract')).should.deep.equal(['option', 'option', 'option']);
    });
});

describe.each(kinds)('when the %s popover part sets its own z-index', (kind) => {
    beforeEach(() => context.render(kind, { pt: { popover: { style: { zIndex: 7 } } } }));

    it('should let the part z-index win', () => {
        context.popover.style.zIndex.should.equal('7');
    });
});

describe.each(kinds)('when the %s parts set their own part markers and states', (kind) => {
    beforeEach(() => context.render(kind, {
        isSelected: (key) => key === 'three',
        pt: {
            popover: partWith({ 'data-cratis-part': 'other', 'data-open': 'false' }),
            listbox: partWith({ 'data-cratis-part': 'other', 'data-open': 'false' }),
            option: partWith({ 'data-cratis-part': 'other', 'data-disabled': 'true', 'data-selected': 'true' }),
        },
    }, 'three'));

    it('should keep the open popover and listbox parts', () => {
        context.popover.getAttribute('data-open')!.should.equal('true');
        context.listbox.getAttribute('data-open')!.should.equal('true');
    });

    it('should keep the option parts and their own states', () => {
        context.options.map((option) => option.dataset.cratisPart).should.deep.equal(['option', 'option', 'option']);
        context.options.map((option) => option.getAttribute('data-disabled')).should.deep.equal([null, 'true', null]);
        context.options.map((option) => option.getAttribute('data-selected')).should.deep.equal([null, null, 'true']);
    });
});
