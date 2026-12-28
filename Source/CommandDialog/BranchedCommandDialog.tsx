// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import React from 'react';
import { useCommandFormContext, useCommandInstance } from '@cratis/arc.react/commands';
import { CommandDialog, type CommandDialogProps } from './CommandDialog';

/**
 * One way of carrying out a dialog: the command it runs and the values it starts with.
 *
 * @typeParam TCommand - The command record type of this branch.
 */
export interface CommandBranch<TCommand extends object> {
    /** The command class this branch binds the dialog to. */
    command: new () => TCommand;

    /** Values this branch starts with, overridden by values carried over from the previous branch. */
    initialValues?: Partial<TCommand>;
}

/**
 * Props for {@link BranchedCommandDialog}.
 *
 * @typeParam TBranch - The key that identifies a branch, typically an enum.
 * @typeParam TCommand - The properties the branches' commands have in common; the fields in the
 * dialog body bind to these.
 * @typeParam TResponse - The response payload type returned by a successful command.
 */
export interface BranchedCommandDialogProps<TBranch extends string | number, TCommand extends object, TResponse = object>
    extends Omit<CommandDialogProps<TCommand, TResponse>, 'command' | 'initialValues' | 'children'> {
    /** The selected branch. The caller owns it, so any control (a dropdown, tabs, radio buttons) can change it. */
    branch: TBranch;

    /** The branches, by key. */
    branches: Record<TBranch, CommandBranch<TCommand>>;

    /**
     * The properties whose values survive a change of branch, so switching how something is done does
     * not lose what was already typed. Anything not listed starts over with the new branch.
     */
    carry?: ReadonlyArray<keyof TCommand>;

    /**
     * The dialog body. A function receives the selected branch, which is how fields appear or
     * disappear with the choice. The control that changes the branch belongs here too: it is outside
     * the command, because the choice is not one of its values.
     */
    children?: React.ReactNode | ((branch: TBranch) => React.ReactNode);
}

type CarriedValues<TCommand extends object> = Partial<TCommand>;

interface CarrierProps<TCommand extends object> {
    keys: ReadonlyArray<keyof TCommand>;
    into: React.MutableRefObject<CarriedValues<TCommand>>;
}

// Sits inside the form so it re-renders whenever a value changes, and remembers the carried ones.
const ValueCarrier = <TCommand extends object>({ keys, into }: CarrierProps<TCommand>) => {
    useCommandFormContext<TCommand>();
    const instance = useCommandInstance<TCommand>();
    const values: CarriedValues<TCommand> = {};
    for (const key of keys) {
        const value = instance[key];
        if (value !== undefined) values[key] = value;
    }
    into.current = values;
    return null;
};

/**
 * A {@link CommandDialog} that can be carried out in more than one way, where each way is a
 * different command. Choosing the branch changes which command the dialog runs; nothing about the
 * choice is sent. Use it when two ways of doing something are two different facts - say, adding
 * something with a key you type and adding it through a sign-in - rather than one command with a
 * field that is sometimes ignored.
 *
 * A command is bound when its form is created, so a branch change rebuilds the form on the new
 * command. The properties named in `carry` are copied across first, so the person keeps what they typed.
 *
 * ```tsx
 * const [source, setSource] = useState(CredentialSource.ApiKey);
 *
 * <BranchedCommandDialog<CredentialSource, AddProviderValues>
 *     branch={source}
 *     branches={{
 *         [CredentialSource.ApiKey]: { command: AddAnthropicProvider },
 *         [CredentialSource.SignIn]: { command: AddClaudeSubscriptionProvider },
 *     }}
 *     carry={['name', 'maxConcurrentJobs']}
 *     title='Add provider'>
 *     {(branch) => (
 *         <>
 *             <Dropdown value={source} options={sourceOptions} onChange={setSource} />
 *             <InputTextField<AddProviderValues> value={(i) => i.name} title='Name' />
 *             {branch === CredentialSource.ApiKey &&
 *                 <InputTextField<AddProviderValues> value={(i) => i.apiKey} title='API key' />}
 *         </>
 *     )}
 * </BranchedCommandDialog>
 * ```
 *
 * @param props The {@link BranchedCommandDialogProps}.
 * @returns The dialog, bound to the command of the selected branch.
 */
export const BranchedCommandDialog = <TBranch extends string | number, TCommand extends object, TResponse = object>({
    branch,
    branches,
    carry = [],
    children,
    ...dialogProps
}: BranchedCommandDialogProps<TBranch, TCommand, TResponse>) => {
    const carried = React.useRef<CarriedValues<TCommand>>({});
    const previous = React.useRef(branch);

    // A new branch starts from what the old one held. The ref is read once per change, before the
    // old form unmounts and the carrier of the new one replaces it.
    const [started, setStarted] = React.useState<{ branch: TBranch; values: CarriedValues<TCommand> }>(
        { branch, values: {} });
    if (previous.current !== branch) {
        previous.current = branch;
        setStarted({ branch, values: { ...carried.current } });
    }

    const selected = branches[branch];
    const body = typeof children === 'function' ? children(branch) : children;

    return (
        <CommandDialog<TCommand, TResponse>
            key={String(started.branch)}
            {...dialogProps}
            command={selected.command}
            initialValues={{ ...selected.initialValues, ...started.values }}>
            <ValueCarrier<TCommand> keys={carry} into={carried} />
            {body}
        </CommandDialog>
    );
};
