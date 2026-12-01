// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { vi } from 'vitest';
import type { StepperChangeEvent } from '../../CommandStepper';
import { transitionStep } from '../../transitionStep';

type Transition = Parameters<typeof transitionStep>[0];

/** A four-step wizard on its second step, with the first step already visited. */
export const a_step_transition = (overrides: Partial<Transition> = {}) => {
    const onActiveStepChange = vi.fn<(index: number) => void>();
    const onVisitedStepsChange = vi.fn<(visitedSteps: Set<number>) => void>();
    const onChangeStep = vi.fn<(event: StepperChangeEvent) => void>();
    const visitedSteps = new Set([0]);
    const transition: Transition = {
        index: 2,
        currentStep: 1,
        stepCount: 4,
        isCurrentStepInvalid: false,
        linear: false,
        visitedSteps,
        onActiveStepChange,
        onVisitedStepsChange,
        onChangeStep,
        ...overrides,
    };

    return { transition, visitedSteps, onActiveStepChange, onVisitedStepsChange, onChangeStep };
};
