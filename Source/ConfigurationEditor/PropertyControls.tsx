// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useId, useMemo } from 'react';
import { PropertyControl } from './PropertyControl';
import type { PropertyChangeProposal } from './PropertyChangeProposal';
import type { PropertyControlsLabels } from './PropertyControlsLabels';
import type { PropertyControlsParts } from './PropertyControlsParts';
import type { PropertyDescriptor } from './PropertyDescriptor';
import type { PropertyGroup } from './PropertyGroup';
import { defaultPropertyControlsLabels } from './defaultPropertyControlsLabels';

/** Props for the {@link PropertyControls} component. */
export interface PropertyControlsProps {
    /** The controls, in titled groups. The host decides what exists; nothing here knows a component or a layout engine. */
    groups: ReadonlyArray<PropertyGroup>;

    /** The current values by property name. The controls are controlled and show exactly these. */
    values: Readonly<Record<string, unknown>>;

    /** Receives a validated, permitted change. Apply it by passing new `values`; ignore it to cancel. */
    onChange: (proposal: PropertyChangeProposal) => void;

    /** The host's rules, run on a value before it is proposed. A message blocks the proposal. */
    validate?: (name: string, value: unknown, values: Readonly<Record<string, unknown>>) => string | undefined;

    /** Validation feedback from the host by property name, for example from a server-side check. */
    messages?: Readonly<Record<string, string>>;

    /** Shows every value as text without letting any change. */
    readOnly?: boolean;

    /** Overrides for the controls' strings. Unset fields fall back to English. */
    labels?: PropertyControlsLabels;

    /** The controls' accessible name. */
    'aria-label'?: string;

    /** The id of the element naming the controls. */
    'aria-labelledby'?: string;

    /** Extra class name on the root. */
    className?: string;

    /** Pass-through attributes for the stable parts. */
    pt?: PropertyControlsParts;
}

const findDescriptor = (groups: ReadonlyArray<PropertyGroup>, name: string): PropertyDescriptor | undefined =>
    groups.flatMap((group) => group.properties).find((property) => property.name === name);

/** Reads a value the record holds itself, never one it inherits, so a property named after an object member reads as unset. */
const ownEntry = <TValue,>(record: Readonly<Record<string, TValue>> | undefined, name: string): TValue | undefined =>
    record !== undefined && Object.hasOwn(record, name) ? record[name] : undefined;

const joinClassNames = (...names: ReadonlyArray<string | undefined>) => names.filter(Boolean).join(' ');

/** Supplied labels win over the English defaults, except where they are left undefined. */
const resolveLabels = (suppliedLabels: PropertyControlsLabels | undefined) => {
    const resolved: Record<string, unknown> = { ...defaultPropertyControlsLabels };
    for (const [key, value] of Object.entries(suppliedLabels ?? {})) if (value !== undefined) resolved[key] = value;
    return resolved as unknown as Required<PropertyControlsLabels>;
};

/** The host's say over a change: whether it may be proposed, and its validation rules. */
type ChangeRules = Pick<PropertyControlsProps, 'groups' | 'values' | 'onChange' | 'validate' | 'readOnly'>;

const isEditable = (groups: ReadonlyArray<PropertyGroup>, name: string) => {
    const descriptor = findDescriptor(groups, name);
    return descriptor !== undefined && descriptor.editable !== false;
};

const valuesAfter = (values: Readonly<Record<string, unknown>>, name: string, value: unknown) => {
    const next: Record<string, unknown> = { ...values, [name]: value };
    if (value === undefined) delete next[name];
    return next;
};

/** Proposes a permitted, valid change and returns the validation message that blocked it, if one did. */
const proposeChange = ({ groups, values, onChange, validate, readOnly }: ChangeRules, name: string, value: unknown): string | undefined => {
    if (readOnly || !isEditable(groups, name)) return undefined;
    const previous = ownEntry(values, name);
    if (previous === value) return undefined;
    const message = validate?.(name, value, values);
    if (message) return message;
    onChange({ name, value, previous, values: valuesAfter(values, name, value) });
    return undefined;
};

/** Everything a group needs to render its title, description and controls. */
interface GroupRendering {
    baseId: string;
    values: Readonly<Record<string, unknown>>;
    messages: Readonly<Record<string, string>> | undefined;
    readOnly: boolean;
    labels: Required<PropertyControlsLabels>;
    pt: PropertyControlsParts | undefined;
    onChange: (name: string, value: unknown) => string | undefined;
}

const renderGroupDescription = (group: PropertyGroup, pt: PropertyControlsParts | undefined) =>
    group.description && (
        <p {...pt?.groupDescription} className={joinClassNames('cratis-property-controls__description', pt?.groupDescription?.className)} data-cratis-part='groupDescription'>
            {group.description}
        </p>
    );

const renderGroup = (group: PropertyGroup, { baseId, values, messages, readOnly, labels, pt, onChange }: GroupRendering) => {
    const titleId = `${baseId}-${group.id.replace(/[^A-Za-z0-9_-]/gu, '_')}`;
    return (
        <section
            key={group.id}
            {...pt?.group}
            aria-labelledby={titleId}
            className={joinClassNames('cratis-property-controls__group', pt?.group?.className)}
            data-cratis-part='group'
            data-group={group.id}
        >
            <h3 {...pt?.groupTitle} id={titleId} className={joinClassNames('cratis-property-controls__title', pt?.groupTitle?.className)} data-cratis-part='groupTitle'>
                {group.title}
            </h3>
            {renderGroupDescription(group, pt)}
            {group.properties.map((descriptor) => (
                <PropertyControl
                    key={descriptor.name}
                    descriptor={descriptor}
                    value={ownEntry(values, descriptor.name)}
                    readOnly={readOnly}
                    message={ownEntry(messages, descriptor.name)}
                    labels={labels}
                    parts={pt}
                    onChange={onChange}
                />
            ))}
        </section>
    );
};

/**
 * Generic property controls driven by host descriptors: text, number, on/off and choice, in titled
 * groups. Use them for the flow, grid-placement or freeform-placement settings of a layout, for a
 * component's own settings, or as the fallback of a {@link ConfigurationEditor}.
 *
 * The controls hold no layout engine and no component registry. A property the host marks
 * `editable: false` is shown as text with the reason it is unavailable, and a change to it is never
 * proposed.
 */
export const PropertyControls = ({
    groups,
    values,
    onChange,
    validate,
    messages,
    readOnly = false,
    labels: suppliedLabels,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    className,
    pt,
}: PropertyControlsProps) => {
    const labels = useMemo(() => resolveLabels(suppliedLabels), [suppliedLabels]);
    const baseId = useId();

    const handleChange = (name: string, value: unknown): string | undefined =>
        proposeChange({ groups, values, onChange, validate, readOnly }, name, value);

    return (
        <div
            {...pt?.root}
            role='group'
            aria-label={ariaLabelledBy ? undefined : ariaLabel}
            aria-labelledby={ariaLabelledBy}
            className={joinClassNames('cratis-property-controls', pt?.root?.className, className)}
            data-cratis-part='root'
            data-cratis-component='PropertyControls'
        >
            {groups.map((group) => renderGroup(group, { baseId, values, messages, readOnly, labels, pt, onChange: handleChange }))}
        </div>
    );
};
