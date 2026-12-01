// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import type { NumberInputParts } from '../NumberInputParts';
import type { NumberInputPartAttributes } from '../NumberInputPartAttributes';
import { a_number_input_adornment, type Adornment } from './given/a_number_input_adornment';

let context: a_number_input_adornment;

beforeEach(() => {
    context = new a_number_input_adornment();
});
afterEach(() => context.unmount());

const adornments: Adornment[] = ['prefix', 'suffix'];
const partsFor = (adornment: Adornment, part: NumberInputPartAttributes): NumberInputParts => ({ [adornment]: part });

describe.each(adornments)('when rendering a %s without an id', (adornment) => {
    describe.each([undefined, ''])('and the id is %j', (id) => {
        beforeEach(() => context.render(adornment, id, { [adornment]: 'Unit' }));

        it('should render nothing', () => {
            context.container.childNodes.length.should.equal(0);
            (context.container.querySelector('span') === null).should.equal(true);
        });
    });
});

describe.each(adornments)('when rendering a %s with an id and no parts', (adornment) => {
    beforeEach(() => context.render(adornment, 'amount-adornment', { [adornment]: 'Unit' }));

    it('should use the id', () => {
        context.element.id.should.equal('amount-adornment');
    });

    it('should render the adornment content', () => {
        context.element.textContent!.should.equal('Unit');
    });

    it('should mark its own part', () => {
        context.attribute('data-cratis-part')!.should.equal(adornment);
    });

    it('should use the adornment and its own class names', () => {
        context.attribute('class')!.split(' ').should.deep.equal([
            'cratis-number-input__adornment',
            `cratis-number-input__${adornment}`,
        ]);
    });

    it('should not set any style', () => {
        (context.attribute('style') === null).should.equal(true);
    });

    it('should not expose any state', () => {
        (context.attribute('data-disabled') === null).should.equal(true);
        (context.attribute('data-invalid') === null).should.equal(true);
        (context.attribute('data-readonly') === null).should.equal(true);
    });
});

describe.each(adornments)('when rendering a %s with part attributes', (adornment) => {
    beforeEach(() => context.render(adornment, 'amount-adornment', {
        [adornment]: 'Unit',
        pt: partsFor(adornment, {
            className: 'part-class',
            style: { color: 'red', '--sample-gap': '2px' },
            title: 'Part title',
            'data-contract': adornment,
        }),
    }));

    it('should append the part class name', () => {
        context.attribute('class')!.split(' ').should.deep.equal([
            'cratis-number-input__adornment',
            `cratis-number-input__${adornment}`,
            'part-class',
        ]);
    });

    it('should apply the part style', () => {
        context.element.style.color.should.equal('red');
        context.element.style.getPropertyValue('--sample-gap').should.equal('2px');
    });

    it('should apply the other part attributes', () => {
        context.attribute('title')!.should.equal('Part title');
        context.attribute('data-contract')!.should.equal(adornment);
    });
});

describe.each(adornments)('when the %s part sets its own id, part marker and states', (adornment) => {
    beforeEach(() => context.render(adornment, 'amount-adornment', {
        [adornment]: 'Unit',
        pt: partsFor(adornment, {
            ...({ id: 'part-id' } as NumberInputPartAttributes),
            'data-cratis-part': 'other',
            'data-disabled': true,
            'data-invalid': true,
            'data-readonly': true,
        }),
    }));

    it('should keep its own id', () => {
        context.element.id.should.equal('amount-adornment');
    });

    it('should keep its own part marker', () => {
        context.attribute('data-cratis-part')!.should.equal(adornment);
    });

    it('should keep its own states', () => {
        (context.attribute('data-disabled') === null).should.equal(true);
        (context.attribute('data-invalid') === null).should.equal(true);
        (context.attribute('data-readonly') === null).should.equal(true);
    });
});

describe.each(adornments.flatMap((adornment) => [
    { adornment, disabled: true, invalid: false, readOnly: false },
    { adornment, disabled: false, invalid: true, readOnly: false },
    { adornment, disabled: false, invalid: false, readOnly: true },
    { adornment, disabled: true, invalid: true, readOnly: true },
]))('when rendering a $adornment with disabled $disabled, invalid $invalid and read only $readOnly', ({ adornment, disabled, invalid, readOnly }) => {
    beforeEach(() => context.render(adornment, 'amount-adornment', { [adornment]: 'Unit', disabled, invalid, readOnly }));

    it('should expose each state only when it is set', () => {
        (context.attribute('data-disabled') === (disabled ? 'true' : null)).should.equal(true);
        (context.attribute('data-invalid') === (invalid ? 'true' : null)).should.equal(true);
        (context.attribute('data-readonly') === (readOnly ? 'true' : null)).should.equal(true);
    });
});

describe('when rendering a prefix with both adornments', () => {
    beforeEach(() => context.render('prefix', 'amount-prefix', { prefix: '$', suffix: 'kg' }));

    it('should render only the prefix content', () => {
        context.element.textContent!.should.equal('$');
    });
});

describe('when rendering a suffix with both adornments', () => {
    beforeEach(() => context.render('suffix', 'amount-suffix', { prefix: '$', suffix: 'kg' }));

    it('should render only the suffix content', () => {
        context.element.textContent!.should.equal('kg');
    });
});
