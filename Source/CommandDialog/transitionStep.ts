// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { StepperChangeEvent } from './CommandStepper';

type StepTransition = {
    index: number;
    currentStep: number;
    stepCount: number;
    isCurrentStepInvalid: boolean;
    linear: boolean;
    fromHeader?: boolean;
    visitedSteps: Set<number>;
    onActiveStepChange?: (index: number) => void;
    onVisitedStepsChange?: (visitedSteps: Set<number>) => void;
    onChangeStep?: (event: StepperChangeEvent) => void;
};

const isWithinSteps = (index: number, stepCount: number) => index >= 0 && index < stepCount;

/** A linear stepper is navigated only from its footer, and never forward past an invalid step. */
const isMoveAllowed = ({ index, currentStep, isCurrentStepInvalid, linear, fromHeader = false }: StepTransition) => {
    const isHeaderBlocked = fromHeader && linear;
    const isForwardBlocked = index > currentStep && isCurrentStepInvalid;
    return !isHeaderBlocked && !isForwardBlocked;
};

const canMoveTo = (transition: StepTransition) =>
    isWithinSteps(transition.index, transition.stepCount) && transition.index !== transition.currentStep && isMoveAllowed(transition);

/** One navigation gate for both wizard footers and their step headers. */
export const transitionStep = (transition: StepTransition) => {
    const { index, currentStep, visitedSteps, onActiveStepChange, onVisitedStepsChange, onChangeStep } = transition;
    if (!onActiveStepChange || !canMoveTo(transition)) {
        return;
    }

    if (index > currentStep) {
        onVisitedStepsChange?.(new Set(visitedSteps).add(currentStep));
    }
    onActiveStepChange(index);
    onChangeStep?.({ index });
};
