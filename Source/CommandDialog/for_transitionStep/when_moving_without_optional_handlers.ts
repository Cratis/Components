// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { transitionStep } from '../transitionStep';
import { a_step_transition } from './given/a_step_transition';

describe('when moving forward without the optional handlers', () => {
    let context: ReturnType<typeof a_step_transition>;

    beforeEach(() => {
        context = a_step_transition({ onVisitedStepsChange: undefined, onChangeStep: undefined });
        transitionStep(context.transition);
    });

    it('should still activate the target step', () => context.onActiveStepChange.mock.calls.should.deep.equal([[2]]));
});
