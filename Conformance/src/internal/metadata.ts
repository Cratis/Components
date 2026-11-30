// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import adapterSchema from '@cratis/components/schemas/ui-adapter.schema.json' with { type: 'json' };
import type { unstable_SlotId, unstable_UiLibrary } from '@cratis/components/renderer';
import type { AdapterPackageMetadata } from '../AdapterPackageMetadata.js';

interface JsonSchemaRule {
    readonly $ref?: string;
    readonly type?: string;
    readonly const?: unknown;
    readonly enum?: readonly unknown[];
    readonly minLength?: number;
    readonly maxLength?: number;
    readonly pattern?: string;
    readonly minItems?: number;
    readonly maxItems?: number;
    readonly uniqueItems?: boolean;
    readonly items?: JsonSchemaRule;
    readonly minProperties?: number;
    readonly maxProperties?: number;
    readonly required?: readonly string[];
    readonly propertyNames?: JsonSchemaRule;
    readonly properties?: Readonly<Record<string, JsonSchemaRule>>;
    readonly additionalProperties?: boolean | JsonSchemaRule;
    readonly allOf?: readonly JsonSchemaRule[];
    readonly if?: JsonSchemaRule;
    readonly then?: JsonSchemaRule;
    readonly oneOf?: readonly JsonSchemaRule[];
}

// SAFETY: the schema is a checked-in Core package artifact validated by renderer-contract and
// archive gates; the public JSON declaration stays unknown so consumers must choose their decoder.
const schema = adapterSchema as JsonSchemaRule;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const valueType = (value: unknown) => {
    if (Array.isArray(value)) return 'array';
    if (value === null) return 'null';
    if (typeof value === 'number' && Number.isInteger(value)) return 'integer';
    return typeof value === 'object' ? 'object' : typeof value;
};

const sameJson = (left: unknown, right: unknown) =>
    JSON.stringify(left) === JSON.stringify(right);

const decodeSegment = (encodedSegment: string) =>
    encodedSegment.replaceAll('~1', '/').replaceAll('~0', '~');

const childOf = (current: unknown, segment: string, reference: string): unknown => {
    if (!isRecord(current) || !Object.hasOwn(current, segment)) {
        throw new Error(`Unresolved schema reference '${reference}'.`);
    }
    return current[segment];
};

const resolveReference = (reference: string): JsonSchemaRule => {
    if (!reference.startsWith('#/')) {
        throw new Error(`Unsupported schema reference '${reference}'.`);
    }
    const resolved = reference
        .slice(2)
        .split('/')
        .reduce<unknown>(
            (current, encodedSegment) =>
                childOf(current, decodeSegment(encodedSegment), reference),
            schema,
        );
    if (!isRecord(resolved)) {
        throw new Error(`Schema reference '${reference}' does not resolve to a rule.`);
    }
    return resolved;
};

type Problems = string[];

interface Validation {
    readonly candidate: unknown;
    readonly rule: JsonSchemaRule;
    readonly location: string;
    readonly problems: Problems;
}

const report = (validation: Validation, message: string) =>
    validation.problems.push(`${validation.location}: ${message}`);

const isBelow = (minimum: number | undefined, actual: number) =>
    minimum !== undefined && actual < minimum;

const isAbove = (maximum: number | undefined, actual: number) =>
    maximum !== undefined && actual > maximum;

const validateValue = (validation: Validation) => {
    const { candidate, rule } = validation;
    if ('const' in rule && !sameJson(candidate, rule.const)) {
        report(validation, `expected ${JSON.stringify(rule.const)}`);
    }
    if (rule.enum && !rule.enum.some((value) => sameJson(value, candidate))) {
        report(validation, 'value is outside the declared enum');
    }
};

const validateString = (validation: Validation, candidate: string) => {
    const { rule } = validation;
    if (isBelow(rule.minLength, candidate.length)) {
        report(validation, `must have at least ${rule.minLength} characters`);
    }
    if (isAbove(rule.maxLength, candidate.length)) {
        report(validation, `must have no more than ${rule.maxLength} characters`);
    }
    if (rule.pattern && !new RegExp(rule.pattern, 'u').test(candidate)) {
        report(validation, `does not match ${rule.pattern}`);
    }
};

const hasDuplicates = (items: readonly unknown[]) =>
    new Set(items.map((item) => JSON.stringify(item))).size !== items.length;

const validateArray = (validation: Validation, candidate: readonly unknown[]) => {
    const { rule, location, problems } = validation;
    if (isBelow(rule.minItems, candidate.length)) {
        report(validation, `must contain at least ${rule.minItems} items`);
    }
    if (isAbove(rule.maxItems, candidate.length)) {
        report(validation, `must contain no more than ${rule.maxItems} items`);
    }
    if (rule.uniqueItems && hasDuplicates(candidate)) {
        report(validation, 'items must be unique');
    }
    const itemRule = rule.items;
    if (!itemRule) return;
    candidate.forEach((item, index) => {
        problems.push(...validateAgainstSchema(item, itemRule, `${location}[${index}]`));
    });
};

const declaredPropertyRule = (rule: JsonSchemaRule, key: string) =>
    rule.properties && Object.hasOwn(rule.properties, key)
        ? rule.properties[key]
        : undefined;

const validatePropertyValue = (
    validation: Validation,
    candidate: Readonly<Record<string, unknown>>,
    key: string,
) => {
    const { rule, location, problems } = validation;
    const propertyRule = declaredPropertyRule(rule, key);
    const valueRule = propertyRule ? propertyRule : rule.additionalProperties;
    if (valueRule === false) {
        report(validation, `unknown property '${key}'`);
    } else if (isRecord(valueRule)) {
        problems.push(
            ...validateAgainstSchema(candidate[key], valueRule, `${location}.${key}`),
        );
    }
};

const validateProperty = (
    validation: Validation,
    candidate: Readonly<Record<string, unknown>>,
    key: string,
) => {
    const { rule, location, problems } = validation;
    if (rule.propertyNames) {
        problems.push(
            ...validateAgainstSchema(
                key,
                rule.propertyNames,
                `${location}.${key} (property name)`,
            ),
        );
    }
    validatePropertyValue(validation, candidate, key);
};

const validateObject = (
    validation: Validation,
    candidate: Readonly<Record<string, unknown>>,
) => {
    const { rule } = validation;
    const keys = Object.keys(candidate);
    if (isBelow(rule.minProperties, keys.length)) {
        report(validation, `must contain at least ${rule.minProperties} properties`);
    }
    if (isAbove(rule.maxProperties, keys.length)) {
        report(validation, `must contain no more than ${rule.maxProperties} properties`);
    }
    for (const required of rule.required ?? []) {
        if (!Object.hasOwn(candidate, required))
            report(validation, `missing required property '${required}'`);
    }
    for (const key of keys) validateProperty(validation, candidate, key);
};

const matches = (candidate: unknown, rule: JsonSchemaRule, location: string) =>
    validateAgainstSchema(candidate, rule, location).length === 0;

const conditionalRule = ({ candidate, rule, location }: Validation) => {
    if (!rule.if || !matches(candidate, rule.if, location)) return undefined;
    return rule.then;
};

const validateCombinators = (validation: Validation) => {
    const { candidate, rule, location, problems } = validation;
    for (const nested of rule.allOf ?? []) {
        problems.push(...validateAgainstSchema(candidate, nested, location));
    }
    const thenRule = conditionalRule(validation);
    if (thenRule) {
        problems.push(...validateAgainstSchema(candidate, thenRule, location));
    }
    if (rule.oneOf) {
        const matched = rule.oneOf.filter((option) =>
            matches(candidate, option, location),
        ).length;
        if (matched !== 1)
            report(validation, `must match exactly one alternative, matched ${matched}`);
    }
};

const validateShape = (validation: Validation) => {
    const { candidate } = validation;
    if (typeof candidate === 'string') validateString(validation, candidate);
    if (Array.isArray(candidate)) validateArray(validation, candidate);
    if (isRecord(candidate)) validateObject(validation, candidate);
};

function validateAgainstSchema(
    candidate: unknown,
    rule: JsonSchemaRule,
    location = '$',
): readonly string[] {
    if (rule.$ref)
        return validateAgainstSchema(candidate, resolveReference(rule.$ref), location);

    const validation: Validation = { candidate, rule, location, problems: [] };
    if (rule.type && valueType(candidate) !== rule.type) {
        report(validation, `expected ${rule.type}, got ${valueType(candidate)}`);
        return validation.problems;
    }
    validateValue(validation);
    validateShape(validation);
    validateCombinators(validation);
    return validation.problems;
}

/** Validates package metadata against the actual published adapter schema. */
export const validateMetadata = (value: unknown): readonly string[] =>
    validateAgainstSchema(value, schema);

type StaticMetadata = AdapterPackageMetadata | Readonly<Record<string, unknown>>;

const sortedOrEmpty = (value: unknown) =>
    Array.isArray(value) ? [...(value as readonly string[])].sort() : [];

const runtimeProfileSlots = (library: unstable_UiLibrary) =>
    [...(library.profileSlots ?? Object.keys(library.slots))].sort();

const identityProblems = (metadata: StaticMetadata, library: unstable_UiLibrary) => {
    const expected: readonly [string, unknown][] = [
        ['id', library.id],
        ['displayName', library.displayName],
        ['abi', `^${library.abi}`],
        ['level', library.level],
        ['profile', library.profile],
    ];
    return expected
        .filter(([key, value]) => (metadata as Readonly<Record<string, unknown>>)[key] !== value)
        .map(([key]) => `${key} differs from runtime manifest`);
};

const modeProblems = (
    modes: Readonly<Record<string, unknown>>,
    library: unstable_UiLibrary,
    runtimeSlots: readonly string[],
) => {
    const problems: string[] = [];
    const modeSlots = Object.keys(modes).sort((left, right) => left.localeCompare(right));
    if (!sameJson(modeSlots, runtimeSlots)) {
        problems.push('mode slots differ from runtime profileSlots');
    }
    for (const slotId of runtimeSlots) {
        if (modes[slotId] !== library.slots[slotId as unstable_SlotId]?.mode)
            problems.push(`mode differs for '${slotId}'`);
    }
    return problems;
};

/** Compares static package metadata to the immutable runtime manifest. */
export const compareMetadata = (
    metadata: AdapterPackageMetadata | Readonly<Record<string, unknown>>,
    library: unstable_UiLibrary,
): readonly string[] => {
    const problems = identityProblems(metadata, library);
    const runtimeSlots = runtimeProfileSlots(library);
    if (!sameJson(sortedOrEmpty(metadata.slots), runtimeSlots))
        problems.push('slots differ from runtime profileSlots');
    if (!sameJson(sortedOrEmpty(metadata.capabilities), [...library.capabilities].sort()))
        problems.push('capabilities differ from runtime manifest');
    if (isRecord(metadata.modes)) {
        problems.push(...modeProblems(metadata.modes, library, runtimeSlots));
    }
    return problems;
};

const capabilitySupport: Readonly<Record<string, readonly string[]>> = {
    'focus.trap': ['dialogs.dialog'],
    'focus.restore': ['dialogs.dialog'],
    'overlay.portal': [
        'common.tooltip',
        'dropdown.select',
        'dialogs.dialog',
        'display.datePicker',
    ],
    'selection.multi': ['dropdown.select'],
    'datetime.i18n': ['display.datePicker'],
    'form.validationMessage': ['common.textInput', 'common.textArea'],
};

const capabilitiesWithoutEvidence: ReadonlySet<string> = new Set([
    'collection.virtualize',
    'machine.binding',
    'paging.server',
]);

const capabilityProblems = (capability: string, slots: ReadonlySet<string>) => {
    const problems: string[] = [];
    const required = capabilitySupport[capability];
    if (required && !required.some((slot) => slots.has(slot)))
        problems.push(`${capability} has no supporting slot`);
    if (capabilitiesWithoutEvidence.has(capability))
        problems.push(`${capability} has no evidence family in this 15-slot harness`);
    return problems;
};

const isRenderable = (library: unstable_UiLibrary, slot: string) => {
    const declaration = library.slots[slot as unstable_SlotId];
    return Boolean(declaration?.render) && declaration?.fidelity !== 'unsupported';
};

/** Rejects capability claims that this bounded harness cannot support with the declared slots. */
export const overDeclaredCapabilities = (
    library: unstable_UiLibrary,
): readonly string[] => {
    const slots = new Set(library.profileSlots ?? Object.keys(library.slots));
    const problems = library.capabilities.flatMap((capability) =>
        capabilityProblems(capability, slots),
    );
    if (library.capabilities.includes('slot.render')) {
        for (const slot of slots) {
            if (!isRenderable(library, slot))
                problems.push(`slot.render over-declared for '${slot}'`);
        }
    }
    return problems;
};
