// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { transitionStep } from '../transitionStep';
import { a_step_transition } from './given/a_step_transition';

describe.each([
    ['from the footer of a linear stepper', { linear: true }],
    ['from the header of a non-linear stepper', { fromHeader: true }],
] as const)('when moving forward %s', (_description, overrides) => {
    let context: ReturnType<typeof a_step_transition>;

    beforeEach(() => {
        context = a_step_transition({ index: 3, ...overrides });
        transitionStep(context.transition);
    });

    it('should mark the current step as visited', () => [...context.onVisitedStepsChange.mock.calls[0][0]].should.deep.equal([0, 1]));
    it('should leave the given visited steps untouched', () => [...context.visitedSteps].should.deep.equal([0]));
    it('should activate the target step', () => context.onActiveStepChange.mock.calls.should.deep.equal([[3]]));
    it('should report the step change', () => context.onChangeStep.mock.calls.should.deep.equal([[{ index: 3 }]]));
    it('should mark the visited steps before activating the target', () =>
        context.onVisitedStepsChange.mock.invocationCallOrder[0].should.be.lessThan(context.onActiveStepChange.mock.invocationCallOrder[0]));
    it('should activate the target before reporting the change', () =>
        context.onActiveStepChange.mock.invocationCallOrder[0].should.be.lessThan(context.onChangeStep.mock.invocationCallOrder[0]));
});
