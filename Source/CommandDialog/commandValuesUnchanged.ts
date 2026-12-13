// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { JsonSerializer } from '@cratis/fundamentals';

// Arc serializes a payload object; this also preserves its handling of optional undefined properties.
const serializeProperty = (name: string, value: unknown): string => JsonSerializer.serialize({ [name]: value });

/** Capture only the properties Arc will send, before an asynchronous confirmation can change them. */
export const snapshotCommandValues = (command: object): Record<string, string> => {
    const instance = command as { propertyDescriptors: { name: string }[] };
    const values = command as Record<string, unknown>;
    const snapshot: Record<string, string> = {};
    for (const { name } of instance.propertyDescriptors ?? []) {
        snapshot[name] = serializeProperty(name, values[name]);
    }
    return snapshot;
};

/** A changed form value invalidates approval, even if it is nested in a command property. */
export const commandValuesUnchanged = (command: object, snapshot: Record<string, string>): boolean => {
    const instance = command as { propertyDescriptors: { name: string }[] };
    const values = command as Record<string, unknown>;
    const descriptors = instance.propertyDescriptors ?? [];
    return descriptors.length === Object.keys(snapshot).length &&
        descriptors.every(({ name }) => Object.hasOwn(snapshot, name) && snapshot[name] === serializeProperty(name, values[name]));
};

const copyValue = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(copyValue);
    if (value instanceof Date) return new Date(value.getTime());
    if (value !== null && typeof value === 'object') {
        const prototype = Object.getPrototypeOf(value);
        if (prototype === Object.prototype || prototype === null) {
            return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, copyValue(entry)]));
        }
    }
    // Class instances (a Guid, a concept) keep their type and are shared; copying them structurally would strip it.
    return value;
};

/**
 * A detached copy of the command values so a transform can change its argument freely.
 * Arrays, plain objects and dates are deep-copied; every other value, such as a class instance,
 * is shared because a structural copy would lose its type.
 */
export const createCommandDraft = <TCommand extends object>(command: TCommand): TCommand => {
    const prototype = Object.getPrototypeOf(command);
    // Arc constructs commands without arguments. If construction fails, don't fake a class instance:
    // private fields can't be detected reliably and its accessors may require them.
    const draft = (prototype === Object.prototype || prototype === null
        ? Object.assign(Object.create(prototype), command)
        : new (prototype.constructor as new () => TCommand)()) as Record<string, unknown>;
    const names = (command as unknown as { propertyDescriptors?: { name: string }[] }).propertyDescriptors ?? [];
    for (const { name } of names) draft[name] = copyValue((command as Record<string, unknown>)[name]);
    return draft as TCommand;
};
