// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import type { NumberInputPartAttributes } from '../NumberInputPartAttributes';
import { a_number_input_step_pair } from './given/a_number_input_step_pair';

let context: a_number_input_step_pair;

beforeEach(() => {
    context = new a_number_input_step_pair();
});
afterEach(() => context.unmount());

describe('when rendering the steps without parts or states', () => {
    beforeEach(() => context.render());

    it('should render the decrement before the increment', () => {
        context.buttons.map((button) => button.dataset.step).should.deep.equal(['decrement', 'increment']);
    });

    it('should mark both as the step part', () => {
        context.buttons.map((button) => button.dataset.cratisPart).should.deep.equal(['step', 'step']);
    });

    it('should use only the step class name', () => {
        context.buttons.map((button) => button.getAttribute('class')).should.deep.equal([
            'cratis-number-input__step',
            'cratis-number-input__step',
        ]);
    });

    it('should hide the step glyphs from assistive technology', () => {
        context.decrement.querySelector('span')!.getAttribute('aria-hidden')!.should.equal('true');
        context.decrement.querySelector('span')!.textContent!.should.equal('−');
        context.increment.querySelector('span')!.getAttribute('aria-hidden')!.should.equal('true');
        context.increment.querySelector('span')!.textContent!.should.equal('+');
    });

    it('should not expose any state', () => {
        context.buttons.forEach((button) => {
            (button.getAttribute('data-disabled') === null).should.equal(true);
            (button.getAttribute('data-invalid') === null).should.equal(true);
            (button.getAttribute('data-readonly') === null).should.equal(true);
        });
    });
});

describe('when rendering the steps with part attributes', () => {
    beforeEach(() => context.render({
        pt: {
            step: {
                className: 'part-class',
                style: { color: 'red', '--sample-gap': '2px' },
                'data-contract': 'step',
            },
        },
    }));

    it('should append the part class name to both', () => {
        context.buttons.map((button) => button.getAttribute('class')).should.deep.equal([
            'cratis-number-input__step part-class',
            'cratis-number-input__step part-class',
        ]);
    });

    it('should apply the part style to both', () => {
        context.buttons.forEach((button) => {
            button.style.color.should.equal('red');
            button.style.getPropertyValue('--sample-gap').should.equal('2px');
        });
    });

    it('should apply the part data attributes to both', () => {
        context.buttons.forEach((button) => {
            button.getAttribute('data-contract')!.should.equal('step');
        });
    });
});

describe('when the step part sets its own part marker, direction and states', () => {
    beforeEach(() => context.render({
        pt: {
            step: {
                'data-cratis-part': 'other',
                'data-step': 'other',
                'data-disabled': true,
                'data-invalid': true,
                'data-readonly': true,
            } as NumberInputPartAttributes,
        },
    }));

    it('should keep their own part markers and directions', () => {
        context.buttons.map((button) => button.dataset.cratisPart).should.deep.equal(['step', 'step']);
        (context.decrement === context.buttons[0]).should.equal(true);
        (context.increment === context.buttons[1]).should.equal(true);
    });

    it('should keep their own states', () => {
        context.buttons.forEach((button) => {
            (button.getAttribute('data-disabled') === null).should.equal(true);
            (button.getAttribute('data-invalid') === null).should.equal(true);
            (button.getAttribute('data-readonly') === null).should.equal(true);
        });
    });
});

describe.each([
    { invalid: true, readOnly: false },
    { invalid: false, readOnly: true },
    { invalid: true, readOnly: true },
])('when rendering the steps with invalid $invalid and read only $readOnly', ({ invalid, readOnly }) => {
    beforeEach(() => context.render({ invalid, readOnly }));

    it('should expose each state only when it is set on both', () => {
        context.buttons.forEach((button) => {
            (button.getAttribute('data-invalid') === (invalid ? 'true' : null)).should.equal(true);
            (button.getAttribute('data-readonly') === (readOnly ? 'true' : null)).should.equal(true);
        });
    });
});

describe('when the number field is disabled', () => {
    beforeEach(() => context.render({}, { 'aria-label': 'Quantity', isDisabled: true }));

    it('should disable both and expose the disabled state', () => {
        context.buttons.forEach((button) => {
            button.disabled.should.equal(true);
            button.getAttribute('data-disabled')!.should.equal('true');
        });
    });
});

describe('when the number field is at its maximum', () => {
    beforeEach(() => context.render({}, { 'aria-label': 'Quantity', maxValue: 5 }));

    it('should expose the disabled state only on the increment', () => {
        (context.decrement.getAttribute('data-disabled') === null).should.equal(true);
        context.increment.getAttribute('data-disabled')!.should.equal('true');
    });
});
