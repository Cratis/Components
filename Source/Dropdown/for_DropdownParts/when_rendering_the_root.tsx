// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { DropdownRoot } from '../DropdownParts';
import { renderPart, unmount, type PartInTheDom } from './given/parts_in_the_dom';

describe('when rendering the root', () => {
    let rendered: PartInTheDom;

    afterEach(async () => {
        await unmount(rendered);
    });

    describe('with every state on and overlapping styles', () => {
        beforeEach(async () => {
            rendered = await renderPart(
                <DropdownRoot
                    pt={{
                        root: { id: 'root-part', style: { color: 'red', padding: 2, margin: 3 } },
                        select: { style: { color: 'blue', padding: 4 } },
                    }}
                    className='own'
                    style={{ color: 'green' }}
                    onBlur={undefined}
                    invalid
                    disabled
                    open
                    selected
                >
                    <span>Child</span>
                </DropdownRoot>,
            );
        });

        it('should pass the root attributes through', () => rendered.rootPart().id.should.equal('root-part'));
        it('should use the given class', () => rendered.rootPart().className.should.equal('own'));
        it('should let the given style win', () => rendered.rootPart().style.color.should.equal('green'));
        it('should let the select style win over the root style', () => rendered.rootPart().style.padding.should.equal('4px'));
        it('should keep the root style', () => rendered.rootPart().style.margin.should.equal('3px'));
        it.each(['data-invalid', 'data-disabled', 'data-open', 'data-selected'])('should carry %s', attribute => {
            rendered.rootPart().getAttribute(attribute)!.should.equal('true');
        });
        it('should hold its children', () => rendered.rootPart().textContent!.should.equal('Child'));
    });

    describe('with every state off and no styles', () => {
        beforeEach(async () => {
            rendered = await renderPart(
                <DropdownRoot pt={undefined} className='own' style={undefined} onBlur={undefined} invalid={false} disabled={undefined} open={false} selected={false}>
                    <span>Child</span>
                </DropdownRoot>,
            );
        });

        it.each(['data-invalid', 'data-disabled', 'data-open', 'data-selected'])('should not carry %s', attribute => {
            rendered.rootPart().hasAttribute(attribute).should.equal(false);
        });
        it('should carry no style', () => (rendered.rootPart().getAttribute('style') ?? '').should.equal(''));
    });
});
