// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import React, { useState, type CSSProperties } from 'react';
import { DialogResult } from '@cratis/arc.react/dialogs';
import { Button } from '../Common/Button';
import { useCratisComponentsConfig } from '../Common/CratisComponentsProvider';
import {
    CommandForm,
    useCommandFormContext,
    useCommandInstance,
    type CommandFormHandle,
    type CommandFormProps,
} from '@cratis/arc.react/commands';
import {
    Dialog,
    type DialogProps,
    type CloseDialog,
    type ConfirmCallback,
    type CancelCallback,
} from '../Dialogs/Dialog';
import type { DialogSliceLocation } from '../configuration/DialogSliceLocation';
import type { StepperCustomizationProps } from './CommandStepper';
import { CommandStepperContent } from './CommandStepperContent';
import type { BeforeExecuteCallback } from './applyBeforeExecute';
import type { ConfirmBeforeExecute } from './confirmBeforeExecute';
import { useCommandExecution } from './useCommandExecution';
import { useRoutedFormHandle } from './useRoutedFormHandle';
import { useDialogClose } from '../Dialogs/useDialogClose';
import { DialogFlightContext, useDialogFlight } from '../Dialogs/useDialogFlight';
import { getStepPanels } from './stepChildren';
import { transitionStep } from './transitionStep';

/**
 * Props for {@link StepperCommandDialog}. Combines the command-form props,
 * the stepper customization props (`linear`, `pt`, …), and dialog-specific
 * props for the outer modal.
 *
 * The Stepper customization props (`pt`/`ptOptions`/`unstyled`) target the
 * inner Stepper. To customize the outer Dialog use `dialogPt`, `dialogPtOptions`,
 * `dialogUnstyled`, and `dialogClassName`.
 *
 * @typeParam TCommand - The command record type.
 * @typeParam TResponse - The response payload type returned by a successful command.
 */
export interface StepperCommandDialogProps<TCommand extends object, TResponse = object>
    extends
        Omit<CommandFormProps<TCommand, TResponse>, 'children' | 'onBeforeExecute'>,
        StepperCustomizationProps {
    /**
     * A transformer invoked with the current command values immediately before
     * the command executes on submit. It **must return** the values to run with
     * (mutated or not) — a callback that returns nothing does not execute the
     * command with `undefined`; the current values are kept and a warning is
     * logged. May be async.
     *
     * ⚠️ It runs **only on submit**, after every step has already been validated,
     * so a value produced here can never satisfy required-field validation. Seed
     * required values through `initialValues`; reserve `onBeforeExecute` for
     * transforms that do not affect validity (for example a generated id).
     */
    onBeforeExecute?: BeforeExecuteCallback<TCommand>;
    /**
     * Ask before executing the transformed command values; only `true` executes.
     * Fields are disabled from submit until the guarded submission settles. If command values change
     * during that time, execution is skipped; confirm the new values again.
     */
    confirmBeforeExecute?: ConfirmBeforeExecute<TCommand>;
    /** Dialog title text. */
    title: string;
    /** Actions rendered in the dialog header before the close button. */
    headerActions?: React.ReactNode;
    /** Suppresses the app-wide header actions registered on `CratisComponentsProvider` for this dialog. */
    hideGlobalHeaderActions?: boolean;
    /** Where this dialog's opener sits in the application; passed to app-wide header actions. */
    sliceLocation?: DialogSliceLocation;
    /** Controls dialog visibility. Defaults to `true`. */
    visible?: boolean;
    /** Dialog width. */
    width?: string;
    /** Custom CSS styles applied to the dialog. */
    style?: CSSProperties;
    /** Custom CSS styles applied to the dialog content area. */
    contentStyle?: CSSProperties;
    /** Whether the dialog can be resized. Defaults to `false`. */
    resizable?: boolean;
    /** Additional validity gate combined with command form validity. */
    isValid?: boolean;
    /** Fallback close callback. */
    onClose?: CloseDialog;
    /** Confirm callback — called only after successful command execution. */
    onConfirm?: ConfirmCallback;
    /**
     * Cancel callback — invoked for every dismissal that is not a successful submit: the X in the
     * dialog header, the Escape key, and the footer Cancel button when `showCancel` is on. Return
     * `true` to let the dialog close through the dialog context. None of the three is offered while
     * the command is executing.
     */
    onCancel?: CancelCallback;
    /** Label for the submit button shown on the last step when valid. Falls back to the provider's `stepper.submit` message, then `'Submit'`. */
    okLabel?: string;
    /** Label for the next step button. Falls back to the provider's `stepper.next` message, then `'Next'`. */
    nextLabel?: string;
    /** Label for the previous step button. Falls back to the provider's `stepper.previous` message, then `'Previous'`. */
    previousLabel?: string;
    /**
     * Show a Cancel action in the footer. Defaults to `false`, leaving the X in the header as the
     * only way to dismiss. Turn it on for a wizard whose dismissal should be as reachable as its
     * submit — a destructive or long flow, or one presented without a visible header.
     */
    showCancel?: boolean;
    /** Label for the footer cancel button. Falls back to the provider's `dialog.cancel` message, then `'Cancel'`. */
    cancelLabel?: string;
    /**
     * Extra CSS class name forwarded to the underlying Cratis Dialog root.
     * Use the inherited `pt`/`ptOptions`/`unstyled` props to customize the Stepper.
     */
    dialogClassName?: string;
    /** Cratis-owned per-part attributes applied to the outer Dialog. */
    dialogPt?: DialogProps['pt'];
    /**
     * @deprecated Cratis dialog parts always merge. Remove this renderer-era option.
     */
    dialogPtOptions?: DialogProps['ptOptions'];
    /**
     * @deprecated Components always uses consumer-owned CSS. Customize through `dialogPt` and CSS instead.
     */
    dialogUnstyled?: boolean;
    /** StepperPanel children defining each wizard step. */
    children?: React.ReactNode;
}

type StepperCommandDialogWrapperProps<TCommand extends object, TResponse = object> = {
    title: string;
    headerActions?: React.ReactNode;
    hideGlobalHeaderActions?: boolean;
    sliceLocation?: DialogSliceLocation;
    visible?: boolean;
    width?: string;
    style?: CSSProperties;
    contentStyle?: CSSProperties;
    resizable?: boolean;
    isValid?: boolean;
    onClose?: CloseDialog;
    onConfirm?: ConfirmCallback;
    onCancel?: CancelCallback;
    onSuccess?: CommandFormProps<TCommand, TResponse>['onSuccess'];
    onValidationFailure?: CommandFormProps<TCommand, TResponse>['onValidationFailure'];
    onFailed?: CommandFormProps<TCommand, TResponse>['onFailed'];
    onException?: CommandFormProps<TCommand, TResponse>['onException'];
    onUnauthorized?: CommandFormProps<TCommand, TResponse>['onUnauthorized'];
    onBeforeExecute?: BeforeExecuteCallback<TCommand>;
    confirmBeforeExecute?: ConfirmBeforeExecute<TCommand>;
    okLabel?: string;
    nextLabel?: string;
    previousLabel?: string;
    showCancel?: boolean;
    cancelLabel?: string;
    dialogClassName?: string;
    dialogPt?: DialogProps['pt'];
    dialogPtOptions?: DialogProps['ptOptions'];
    dialogUnstyled?: boolean;
    formRef?: React.Ref<CommandFormHandle>;
    innerFormRef?: React.RefObject<CommandFormHandle | null>;
    children?: React.ReactNode;
} & StepperCustomizationProps;

const StepperCommandDialogWrapper = <TCommand extends object, TResponse = object>({
    title,
    headerActions,
    hideGlobalHeaderActions,
    sliceLocation,
    visible = true,
    width = '600px',
    style,
    contentStyle,
    resizable = false,
    isValid,
    onClose,
    onConfirm,
    onCancel,
    onSuccess,
    onValidationFailure,
    onFailed,
    onException,
    onUnauthorized,
    onBeforeExecute,
    confirmBeforeExecute,
    okLabel,
    nextLabel,
    previousLabel,
    showCancel = false,
    cancelLabel,
    linear = true,
    orientation,
    headerPosition,
    start,
    end,
    onChangeStep,
    pt,
    ptOptions,
    unstyled,
    dialogClassName,
    dialogPt,
    dialogPtOptions,
    dialogUnstyled,
    formRef,
    innerFormRef,
    children,
}: StepperCommandDialogWrapperProps<TCommand, TResponse>) => {
    const { messages } = useCratisComponentsConfig();
    const stepperMessages = messages?.stepper;
    const dialogMessages = messages?.dialog;
    const resolvedOkLabel = okLabel ?? stepperMessages?.submit ?? 'Submit';
    const resolvedNextLabel = nextLabel ?? stepperMessages?.next ?? 'Next';
    const resolvedPreviousLabel =
        previousLabel ?? stepperMessages?.previous ?? 'Previous';
    const resolvedCancelLabel = cancelLabel ?? dialogMessages?.cancel ?? 'Cancel';
    const {
        setCommandValues,
        setCommandResult,
        isValid: isCommandFormValid,
        getFieldError,
        commandVersion,
        customFieldErrors,
        validateCustomFieldErrors,
    } = useCommandFormContext<TCommand>();
    const commandInstance = useCommandInstance<TCommand>();
    const submission = useCommandExecution<TCommand, TResponse>(
        commandInstance, setCommandValues, onBeforeExecute, confirmBeforeExecute, onException, commandVersion,
        validateCustomFieldErrors,
    );
    const isBusy = submission.isSubmitting;
    const [activeStep, setActiveStep] = useState(0);
    const [visitedSteps, setVisitedSteps] = useState<Set<number>>(new Set([0]));
    const [stepErrors, setStepErrors] = useState<boolean[]>([]);

    // Only the steps that actually render count. That count is not fixed: a conditional step
    // (`{condition && <StepperPanel/>}`) can disappear after the user has already advanced past
    // it — a late-resolving query or a `currentValues` overlay flipping the condition is enough.
    // The step the wizard is on is therefore clamped into the set that still renders, and the
    // last/first tests are inequalities, so an index left stranded above the end still resolves
    // to the last surviving step instead of a step that is neither last nor navigable. Same
    // shape as CommandStepperContent, which this dialog's body is.
    const stepCount = getStepPanels(children).length;
    const currentStep = Math.min(Math.max(activeStep, 0), Math.max(stepCount - 1, 0));
    const isLastStep = currentStep >= stepCount - 1;
    const isFirstStep = currentStep <= 0;
    const isDialogValid = isValid !== false && isCommandFormValid;
    const isCurrentStepInvalid = stepErrors[currentStep] ?? false;
    const changeStep = (index: number) => transitionStep({
        index,
        currentStep,
        stepCount,
        isCurrentStepInvalid,
        linear,
        visitedSteps,
        onActiveStepChange: setActiveStep,
        onVisitedStepsChange: setVisitedSteps,
        onChangeStep,
    });

    // Both close paths this wrapper owns — the footer Cancel and the successful Submit — run the
    // caller's gate before closing through the dialog host. The header X and Escape are owned by
    // the outer Cratis Dialog instead, which runs the same `onCancel` / `onClose` callbacks; that
    // keeps one contract for the caller no matter which affordance was used.
    // A submission and a dismissal reserve the dialog against each other for as long as either is
    // being decided, and a close that settles after its opening has ended is dropped. The outer
    // Dialog shares the same in-flight state for the affordances it owns.
    const flight = useDialogFlight(visible);
    const handleClose = useDialogClose({ onClose, onConfirm, onCancel }, () => undefined, flight);

    // Busy is set before anything is awaited, not just around execute(). `onBeforeExecute` may be
    // async, and from the moment Submit is pressed the dialog is committed to running the command -
    // so every dismissal has to be withdrawn for the whole window, not only for the part of it the
    // request is in flight. Setting it after the transform would leave Cancel live while the command
    // is already on its way: the operator cancels, the dialog closes reporting cancellation, the
    // transform resolves, and the command executes anyway. The `finally` is what releases it, so the
    // flag is cleared on the failure paths and on a transform that throws just as it is on success.
    // Result callbacks run after the submission releases busy.
    const submit = async (opening: { isCurrent: () => boolean }) => {
        const result = await submission.run();
        if (!result) return undefined;
        // The form already published and reported a custom field error caught after the transform.
        if (submission.wasReported(result)) return result;

        if (!result.isSuccess) {
            await onFailed?.(result);
            if (result.hasExceptions) {
                await onException?.(result.exceptionMessages, result.exceptionStackTrace);
            }
            if (!result.isAuthorized) await onUnauthorized?.();
            if (!result.isValid) {
                await onValidationFailure?.(result.validationResults);
            }
            if (submission.isMounted()) setCommandResult(result);
            return result;
        }

        await onSuccess?.(result.response as TResponse);
        // The close belongs to the opening that submitted; a newer opening is not closed by it.
        if (opening.isCurrent()) await handleClose(DialogResult.Ok);
        return result;
    };

    // The Submit button and `formRef.execute()` are one path: both reserve the dialog for the whole
    // submission, so neither can run alongside a dismissal that is still being decided.
    const handleSubmit = async () => {
        const reservation = flight.begin('commit');
        if (!reservation) return undefined;
        try {
            return await submit(reservation);
        } finally {
            reservation.release();
        }
    };
    useRoutedFormHandle<TResponse>(formRef, innerFormRef, {
        submit: handleSubmit,
        isSubmitting: isBusy,
        isRunning: submission.isRunning,
        customFieldErrors,
        validateCustomFieldErrors,
        publishResult: (result) => { if (submission.isMounted()) setCommandResult(result); },
        onFailed,
        onValidationFailure,
    });

    const footer = (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                width: '100%',
                gap: '0.75rem',
            }}
        >
            {showCancel && (
                <Button
                    variant='outline'
                    onClick={() => void handleClose(DialogResult.Cancelled)}
                    disabled={isBusy}
                    style={{ width: 'auto' }}
                >
                    <span>{resolvedCancelLabel}</span>
                </Button>
            )}
            {!isFirstStep && (
                <Button
                    variant='outline'
                    onClick={() => changeStep(currentStep - 1)}
                    disabled={isBusy}
                    style={{ width: 'auto' }}
                >
                    <span>{resolvedPreviousLabel}</span>
                </Button>
            )}
            <div style={{ flex: 1 }} />
            {!isLastStep && (
                <Button
                    onClick={() => changeStep(currentStep + 1)}
                    disabled={isBusy || isCurrentStepInvalid}
                    style={{ width: 'auto' }}
                >
                    <span>{resolvedNextLabel}</span>
                </Button>
            )}
            {isLastStep && isDialogValid && (
                <Button
                    onClick={() => void handleSubmit()}
                    disabled={isBusy}
                    autoFocus
                    style={{ width: 'auto' }}
                >
                    {isBusy && (
                        <span className='cratis-dialog__spinner' aria-hidden='true' />
                    )}
                    <span>{resolvedOkLabel}</span>
                </Button>
            )}
        </div>
    );

    // The header X and the Escape key are withdrawn on the same flag as the footer Cancel. A
    // dismissal that still worked mid-flight would close the dialog and then let onSuccess fire on
    // a dialog that is already gone. `dismissable` is the single switch on the Cratis Dialog that
    // governs all three affordances — the header close button, the backdrop click
    // and `closeOnEscape` — so withdrawing it withdraws every dismissal at once.
    return (
        <DialogFlightContext.Provider value={flight}>
            <Dialog
                title={title}
                headerActions={headerActions}
                hideGlobalHeaderActions={hideGlobalHeaderActions}
                sliceLocation={sliceLocation}
                isCommandDialog
                visible={visible}
                width={width}
                style={style}
                contentStyle={contentStyle}
                resizable={resizable}
                dismissable={!isBusy}
                buttons={footer}
                onCancel={onCancel}
                onClose={onClose}
                className={dialogClassName}
                pt={dialogPt}
                ptOptions={dialogPtOptions}
                unstyled={dialogUnstyled}
            >
                <CommandStepperContent
                    activeStep={currentStep}
                    visitedSteps={visitedSteps}
                    getFieldError={getFieldError}
                    onActiveStepChange={setActiveStep}
                    onVisitedStepsChange={setVisitedSteps}
                    onStepErrorsChange={setStepErrors}
                    showNavigation={false}
                    showSubmit={false}
                    isSubmitting={confirmBeforeExecute !== undefined && isBusy}
                    disableFieldsWhileSubmitting={confirmBeforeExecute !== undefined}
                    linear={linear}
                    orientation={orientation}
                    headerPosition={headerPosition}
                    start={start}
                    end={end}
                    onChangeStep={onChangeStep}
                    pt={pt}
                    ptOptions={ptOptions}
                    unstyled={unstyled}
                >
                    {children}
                </CommandStepperContent>
            </Dialog>
        </DialogFlightContext.Provider>
    );
};

/**
 * A multi-step wizard dialog backed by a single Cratis Arc command. Wraps
 * the Cratis-owned Stepper inside a Cratis {@link Dialog}, tracks per-step
 * visit state, surfaces inline error indicators on steps with invalid
 * fields, and executes the bound command when the user submits the last
 * step. Use it when one command has enough fields that they should be
 * broken into named stages; for single-stage commands, use
 * {@link CommandDialog}.
 *
 * ## What `TCommand` is
 *
 * `TCommand` is the auto-generated TypeScript class produced by the Arc
 * proxy generator from a C# `[Command]` record. The wizard fields all bind
 * to properties on this single command — the multi-step UI is purely a
 * presentation grouping of one command's fields, not multiple commands.
 *
 * ## What's unique vs. {@link CommandDialog}
 *
 * - **Progressive disclosure**: fields are grouped into `<StepperPanel>`
 *   children and the user advances through them with explicit Previous /
 *   Next buttons before reaching Submit on the last step.
 * - **Per-step error indicators**: the step number circle paints red when
 *   any field inside that step has a validation error and the step has
 *   been visited, so a long wizard doesn't hide a single-field error on
 *   page 1 behind page 4. The CratisStepper handles this by reading
 *   `getFieldError` from the form context and inspecting which fields
 *   belong to which step.
 * - **Visited tracking**: only visited steps show error indicators; an
 *   un-visited step is never marked red just because its fields are blank.
 * - **Linear mode (default)**: the user must complete a step before
 *   advancing. Set `linear={false}` to allow free navigation.
 * - **Submit only fires on the last step**: the command runs through Arc's
 *   command pipeline only when the user clicks the final Submit button —
 *   not on every Next click. Failure paths
 *   (`onValidationFailure` / `onFailed`) work exactly like
 *   {@link CommandDialog}: dialog stays open, errors surface back to the
 *   form.
 *
 * ## Typed dialog host usage
 *
 * Same pattern as {@link CommandDialog} — combine with
 * `useDialog<CommandResult<TResponse>>()` from `@cratis/arc.react/dialogs`
 * to get a fully-typed result at the call site:
 *
 * ```tsx
 * import { useDialog, DialogResult } from '@cratis/arc.react/dialogs';
 * import { StepperCommandDialog, StepperPanel } from '@cratis/components/CommandDialog';
 * import { RegisterOrder } from './RegisterOrder';   // proxy from C#
 *
 * const RegisterOrderDialog = () => {
 *     const { closeDialog } = useDialogContext<CommandResult<RegisterOrderResponse>>();
 *     return (
 *         <StepperCommandDialog<RegisterOrder, RegisterOrderResponse>
 *             command={RegisterOrder}
 *             title="New order"
 *             onSuccess={() => closeDialog(DialogResult.Ok)}
 *             onCancel={() => closeDialog(DialogResult.Cancelled)}>
 *             <StepperPanel header="Customer">
 *                 <InputTextField value={c => c.customerName} title="Name" />
 *                 <InputTextField value={c => c.email} title="Email" />
 *             </StepperPanel>
 *             <StepperPanel header="Items">
 *                 <ChipsField value={c => c.items} title="Items" />
 *                 <NumberField value={c => c.quantity} title="Quantity" min={1} />
 *             </StepperPanel>
 *             <StepperPanel header="Confirm">
 *                 <CheckboxField value={c => c.confirmed} label="I confirm the order" />
 *             </StepperPanel>
 *         </StepperCommandDialog>
 *     );
 * };
 * ```
 *
 * ## Styling
 *
 * The inherited `pt` / `ptOptions` / `unstyled` props target the inner
 * **Stepper**. Use `dialogPt` / `dialogPtOptions` / `dialogUnstyled` /
 * `dialogClassName` to style the outer **Dialog** independently. See the
 * [pass-through cheat sheet](../../Documentation/Styling/pass-through.md)
 * for the slot reference.
 *
 * @typeParam TCommand - The command class (proxy generated from C# `[Command]`).
 * @typeParam TResponse - The success payload type returned by the command's `Handle()` method on the backend.
 * @param props - {@link StepperCommandDialogProps}.
 */
const StepperCommandDialogComponent = <
    TCommand extends object = object,
    TResponse = object,
>(
    props: StepperCommandDialogProps<TCommand, TResponse>,
) => {
    const {
        title,
        headerActions,
        hideGlobalHeaderActions,
        sliceLocation,
        visible,
        width,
        style,
        contentStyle,
        resizable,
        isValid,
        onClose,
        onConfirm,
        onCancel,
        onBeforeExecute,
        confirmBeforeExecute,
        okLabel,
        nextLabel,
        previousLabel,
        showCancel,
        cancelLabel,
        linear,
        orientation,
        headerPosition,
        start,
        end,
        onChangeStep,
        pt,
        ptOptions,
        unstyled,
        dialogClassName,
        dialogPt,
        dialogPtOptions,
        dialogUnstyled,
        formRef,
        children,
        ...commandFormProps
    } = props;
    // The form keeps its own handle; the caller's `formRef` is published by the wrapper instead, with
    // `execute` routed through the dialog's submission.
    const innerFormRef = React.useRef<CommandFormHandle>(null);

    return (
        <CommandForm<TCommand, TResponse> {...commandFormProps} formRef={innerFormRef}>
            <StepperCommandDialogWrapper<TCommand, TResponse>
                title={title}
                headerActions={headerActions}
                hideGlobalHeaderActions={hideGlobalHeaderActions}
                sliceLocation={sliceLocation}
                visible={visible}
                width={width}
                style={style}
                contentStyle={contentStyle}
                resizable={resizable}
                isValid={isValid}
                onClose={onClose}
                onConfirm={onConfirm}
                onCancel={onCancel}
                onSuccess={props.onSuccess}
                onValidationFailure={props.onValidationFailure}
                onFailed={props.onFailed}
                onException={props.onException}
                onUnauthorized={props.onUnauthorized}
                onBeforeExecute={onBeforeExecute}
                confirmBeforeExecute={confirmBeforeExecute}
                okLabel={okLabel}
                nextLabel={nextLabel}
                previousLabel={previousLabel}
                showCancel={showCancel}
                cancelLabel={cancelLabel}
                linear={linear}
                orientation={orientation}
                headerPosition={headerPosition}
                start={start}
                end={end}
                onChangeStep={onChangeStep}
                pt={pt}
                ptOptions={ptOptions}
                unstyled={unstyled}
                dialogClassName={dialogClassName}
                dialogPt={dialogPt}
                dialogPtOptions={dialogPtOptions}
                dialogUnstyled={dialogUnstyled}
                formRef={formRef}
                innerFormRef={innerFormRef}
            >
                {children}
            </StepperCommandDialogWrapper>
        </CommandForm>
    );
};

/**
 * A multi-step wizard dialog backed by a single Cratis Arc command. Wraps
 * the Cratis-owned Stepper inside a Cratis {@link Dialog}, tracks per-step
 * visit state, surfaces inline error indicators on steps with invalid
 * fields, and executes the bound command when the user submits the last
 * step. Use it when one command has enough fields that they should be
 * broken into named stages; for single-stage commands, use
 * {@link CommandDialog}.
 *
 * See {@link StepperCommandDialogComponent} for full documentation.
 *
 * @typeParam TCommand - The command class (proxy generated from C# `[Command]`).
 * @typeParam TResponse - The success payload type returned by the command's `Handle()` method on the backend.
 */
export const StepperCommandDialog = StepperCommandDialogComponent;
