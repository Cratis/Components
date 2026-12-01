// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { transitionStep } from '../transitionStep';
import { a_step_transition } from './given/a_step_transition';

describe('when moving backward from an invalid step', () => {
    let context: ReturnType<typeof a_step_transition>;

    beforeEach(() => {
        context = a_step_transition({ index: 0, isCurrentStepInvalid: true, fromHeader: true });
        transitionStep(context.transition);
    });

    it('should not change the visited steps', () => context.onVisitedStepsChange.mock.calls.length.should.equal(0));
    it('should activate the target step', () => context.onActiveStepChange.mock.calls.should.deep.equal([[0]]));
    it('should report the step change', () => context.onChangeStep.mock.calls.should.deep.equal([[{ index: 0 }]]));
});
