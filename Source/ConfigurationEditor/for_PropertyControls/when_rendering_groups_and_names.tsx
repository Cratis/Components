// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import 'chai/register-should.js';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { Mount } from '../for_OrderedItemEditor/Mount';
import type { PropertyChangeProposal } from '../PropertyChangeProposal';
import { Harness } from './given';

const mount = new Mount();
beforeEach(() => mount.setup());
afterEach(() => mount.teardown());

const root = () => mount.parts('root')[0];

describe('when rendering groups with root parts and a class name', () => {
    beforeEach(async () => {
        await mount.render(<Harness proposals={[]} className='sample-root' pt={{ root: { className: 'sample-part' }, group: { className: 'sample-group' } }} />);
    });

    it('should name the root by its label', () => root().getAttribute('aria-label')!.should.equal('Layout settings'));
    it('should combine the root classes', () => root().className.should.equal('cratis-property-controls sample-part sample-root'));
    it('should combine the group classes', () => mount.parts('group')[0].className.should.equal('cratis-property-controls__group sample-group'));
    it('should name every group by its own title', () =>
        mount.parts('group').map((group) => mount.container.querySelector(`[id="${group.getAttribute('aria-labelledby')}"]`)?.textContent)
            .should.deep.equal(['Flow', 'Grid placement', 'Freeform placement']));
    it('should describe only the groups that have a description', () => mount.parts('groupDescription').map((description) => description.textContent).should.deep.equal(['Applies inside a grid.']));
});

describe('when the root is labelled by another element', () => {
    beforeEach(async () => {
        await mount.render(<Harness proposals={[]} aria-labelledby='sample-heading' />);
    });

    it('should point at the labelling element', () => root().getAttribute('aria-labelledby')!.should.equal('sample-heading'));
    it('should not also carry its own label', () => root().hasAttribute('aria-label').should.equal(false));
});

describe('when a group id holds characters an id cannot', () => {
    beforeEach(async () => {
        await mount.render(<Harness proposals={[]} groups={[{ id: 'sample group/1', title: 'Sample', properties: [] }]} />);
    });

    it('should name the group by its title through an id without those characters', () => {
        const titleId = mount.parts('group')[0].getAttribute('aria-labelledby')!;
        [/[\s/]/u.test(titleId), mount.parts('groupTitle')[0].id === titleId].should.deep.equal([false, true]);
    });
});

describe('when only some labels are overridden', () => {
    beforeEach(async () => {
        await mount.render(<Harness proposals={[]} labels={{ unset: 'Nothing chosen', on: undefined }} />);
    });

    it('should use the overridden label', () =>
        Array.from(mount.container.querySelectorAll('option')).map((option) => option.textContent).should.include('Nothing chosen'));
});

describe('when a property is named after an object member', () => {
    const proposals: PropertyChangeProposal[] = [];

    beforeEach(async () => {
        proposals.length = 0;
        await mount.render(
            <Harness
                proposals={proposals}
                groups={[{ id: 'sample', title: 'Sample', properties: [{ kind: 'text', name: 'constructor', label: 'Sample' }] }]}
            />,
        );
        await mount.type(mount.container.querySelector<HTMLInputElement>('input')!, 'Value');
    });

    it('should propose the change from no previous value', () =>
        proposals.map((proposal) => [proposal.value, proposal.previous]).should.deep.equal([['Value', undefined]]));
});
