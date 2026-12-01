// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { transitionStep } from '../transitionStep';
import { a_step_transition } from './given/a_step_transition';

describe.each([
    ['the target is before the first step', { index: -1 }],
    ['the target is past the last step', { index: 4 }],
    ['the target is the current step', { index: 1 }],
    ['a linear stepper is navigated from its header', { index: 0, linear: true, fromHeader: true }],
    ['moving forward from an invalid step', { index: 2, isCurrentStepInvalid: true }],
] as const)('when the transition is refused because %s', (_description, overrides) => {
    let context: ReturnType<typeof a_step_transition>;

    beforeEach(() => {
        context = a_step_transition(overrides);
        transitionStep(context.transition);
    });

    it('should not change the active step', () => context.onActiveStepChange.mock.calls.length.should.equal(0));
    it('should not change the visited steps', () => context.onVisitedStepsChange.mock.calls.length.should.equal(0));
    it('should not report a step change', () => context.onChangeStep.mock.calls.length.should.equal(0));
});

describe('when the transition is refused because there is no active step handler', () => {
    let context: ReturnType<typeof a_step_transition>;

    beforeEach(() => {
        context = a_step_transition({ onActiveStepChange: undefined });
        transitionStep(context.transition);
    });

    it('should not change the visited steps', () => context.onVisitedStepsChange.mock.calls.length.should.equal(0));
    it('should not report a step change', () => context.onChangeStep.mock.calls.length.should.equal(0));
    it('should leave the visited steps as they were', () => [...context.visitedSteps].should.deep.equal([0]));
});
