// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { NumberInputCommitReason } from '../NumberInputCommitReason';
import { a_number_input_step_pair } from './given/a_number_input_step_pair';

let context: a_number_input_step_pair;

beforeEach(() => {
    context = new a_number_input_step_pair();
});
afterEach(() => context.unmount());

describe.each([
    { step: 'decrement' as const, expected: 4 },
    { step: 'increment' as const, expected: 6 },
])('when pressing the $step', ({ step, expected }) => {
    beforeEach(async () => {
        await context.render();
        await context.press(context[step]);
    });

    it('should step the number field value in its direction', () => {
        context.fieldChanges.mock.calls.should.deep.equal([[expected]]);
    });

    it('should schedule a step commit', () => {
        context.scheduleCommit.mock.calls.should.deep.equal([[NumberInputCommitReason.Step]]);
    });
});
