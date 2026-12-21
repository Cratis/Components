// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import {
    activeStep, click, execution, renderNavigation, submitNatively, unmount, validation,
    type InlineStepperInTheDom,
} from '../given/an_inline_stepper_in_the_dom';

describe('when submitting natively after going back from the last step', () => {
    let stepper: InlineStepperInTheDom;
    let executionsOnFirstStep: number;
    let executionsOnLastStep: number;

    beforeEach(async () => {
        validation.invalid = false;
        execution.calls = 0;
        execution.result.isSuccess = true;
        stepper = await renderNavigation();
        await click(stepper, 'Next');
        await click(stepper, 'Previous');
        await submitNatively(stepper);
        executionsOnFirstStep = execution.calls;
        await click(stepper, 'Next');
        await submitNatively(stepper);
        executionsOnLastStep = execution.calls;
    });

    afterEach(async () => await unmount(stepper));

    it('should not execute the command before the last step', () => {
        activeStep(stepper).should.equal('1');
        executionsOnFirstStep.should.equal(0);
    });

    it('should execute the command exactly once on the last step', () => {
        executionsOnLastStep.should.equal(1);
    });
});
