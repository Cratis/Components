// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import type { NumberInputParts } from '../NumberInputParts';
import { a_number_input_step_pair } from './given/a_number_input_step_pair';

let context: a_number_input_step_pair;

beforeEach(() => {
    context = new a_number_input_step_pair();
});
afterEach(() => context.unmount());

const labelledStepPart = { step: { 'aria-labelledby': 'part-label' } } as NumberInputParts;

describe('when labelled by an external label', () => {
    beforeEach(() => context.render({ 'aria-labelledby': 'external-label' }));

    it('should label each step by its own id and the external label', () => {
        context.buttons.forEach((button) => {
            button.id.should.not.equal('');
            button.getAttribute('aria-labelledby')!.should.equal(`${button.id} external-label`);
        });
    });
});

describe('when labelled by an external label while the step part has its own labelling', () => {
    beforeEach(() => context.render({ 'aria-labelledby': 'external-label', pt: labelledStepPart }));

    it('should label each step by its own id and the external label', () => {
        context.buttons.forEach((button) => {
            button.getAttribute('aria-labelledby')!.should.equal(`${button.id} external-label`);
        });
    });
});

describe('when not labelled by an external label while the step part has its own labelling', () => {
    beforeEach(() => context.render({ pt: labelledStepPart }));

    it('should keep the labelling of the step', () => {
        context.buttons.forEach((button) => {
            button.getAttribute('aria-labelledby')!.should.equal('part-label');
        });
    });
});

describe('when neither labelled by an external label nor by the step part', () => {
    beforeEach(() => context.render());

    it('should not label the steps by any label', () => {
        context.buttons.forEach((button) => {
            (button.getAttribute('aria-labelledby') === null).should.equal(true);
        });
    });
});
