// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { createRef } from 'react';
import { DropdownFilterInput } from '../DropdownParts';
import { renderPart, unmount, type PartInTheDom } from './given/parts_in_the_dom';

describe('when rendering the filter input', () => {
    let rendered: PartInTheDom;
    const inputRef = createRef<HTMLInputElement>();

    afterEach(async () => {
        await unmount(rendered);
    });

    describe('with every state on and input and filter parts', () => {
        beforeEach(async () => {
            rendered = await renderPart(
                <DropdownFilterInput
                    pt={{
                        input: { className: 'input-part', style: { color: 'red', margin: 3 } },
                        filter: { className: 'filter-part', title: 'Filter title', style: { color: 'blue' } },
                    }}
                    inputRef={inputRef}
                    id='filter-id'
                    placeholder='Search'
                    tabIndex={-1}
                    invalid
                    disabled
                    open
                />,
            );
        });

        it('should be the referenced input', () => (inputRef.current === rendered.filter()).should.be.true);
        it('should take the id', () => rendered.filter().id.should.equal('filter-id'));
        it('should take the placeholder', () => rendered.filter().getAttribute('placeholder')!.should.equal('Search'));
        it('should take the tab index', () => rendered.filter().tabIndex.should.equal(-1));
        it('should be marked invalid', () => rendered.filter().getAttribute('aria-invalid')!.should.equal('true'));
        it('should pass the filter attributes through', () => rendered.filter().getAttribute('title')!.should.equal('Filter title'));
        it('should add the input class', () => rendered.filter().classList.contains('input-part').should.be.true);
        it('should add the filter class', () => rendered.filter().classList.contains('filter-part').should.be.true);
        it('should let the filter style win over the input style', () => rendered.filter().style.color.should.equal('blue'));
        it('should keep the input style', () => rendered.filter().style.margin.should.equal('3px'));
        it.each(['data-invalid', 'data-open'])('should carry %s', attribute => {
            rendered.filter().getAttribute(attribute)!.should.equal('true');
        });
    });

    describe('with every state off and no parts', () => {
        beforeEach(async () => {
            rendered = await renderPart(
                <DropdownFilterInput
                    pt={undefined}
                    inputRef={inputRef}
                    id={undefined}
                    placeholder={undefined}
                    tabIndex={undefined}
                    invalid={false}
                    disabled={undefined}
                    open={false}
                />,
            );
        });

        it('should not be marked invalid', () => rendered.filter().hasAttribute('aria-invalid').should.be.false);
        it.each(['data-invalid', 'data-open'])('should not carry %s', attribute => {
            rendered.filter().hasAttribute(attribute).should.equal(false);
        });
        it('should carry no style', () => (rendered.filter().getAttribute('style') ?? '').should.equal(''));
    });
});
