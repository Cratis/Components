// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

const isRecord = (value) =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const valueType = (value) => {
    if (Array.isArray(value)) return 'array';
    if (value === null) return 'null';
    if (typeof value === 'number' && Number.isInteger(value)) return 'integer';
    return typeof value === 'object' ? 'object' : typeof value;
};
/** An integer is also a number, as in JSON Schema; `integer` stays strict. */
const matchesType = (value, type) =>
    valueType(value) === type || (type === 'number' && valueType(value) === 'integer');
const sameJson = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const decodePointerSegment = (encodedSegment) =>
    encodedSegment.replaceAll('~1', '/').replaceAll('~0', '~');

/** Resolves a local `#/...` JSON pointer against the root schema to the rule it names. */
const resolveReference = (schema, reference) => {
    if (!reference.startsWith('#/'))
        throw new Error(`Unsupported schema reference '${reference}'.`);
    let current = schema;
    for (const segment of reference.slice(2).split('/').map(decodePointerSegment)) {
        if (!isRecord(current) || !Object.hasOwn(current, segment)) {
            throw new Error(`Unresolved schema reference '${reference}'.`);
        }
        current = current[segment];
    }
    if (!isRecord(current))
        throw new Error(`Schema reference '${reference}' does not resolve to a rule.`);
    return current;
};

const anyValue = () => true;
const isString = (value) => typeof value === 'string';
const lengthOf = (value) => value.length;
const propertyCountOf = (value) => Object.keys(value).length;

const CHARACTERS = { verb: 'must have', noun: 'characters' };
const ITEMS = { verb: 'must contain', noun: 'items' };
const PROPERTIES = { verb: 'must contain', noun: 'properties' };

/** A check reporting a count below the bound a rule declares under `keyword`. */
const atLeast =
    (keyword, { verb, noun }, countOf) =>
    (value, rule, { add }) => {
        const minimum = rule[keyword];
        if (minimum !== undefined && countOf(value) < minimum)
            add(`${verb} at least ${minimum} ${noun}`);
    };

/** A check reporting a count above the bound a rule declares under `keyword`. */
const noMoreThan =
    (keyword, { verb, noun }, countOf) =>
    (value, rule, { add }) => {
        const maximum = rule[keyword];
        if (maximum !== undefined && countOf(value) > maximum)
            add(`${verb} no more than ${maximum} ${noun}`);
    };

const checkConst = (value, rule, { add }) => {
    if (Object.hasOwn(rule, 'const') && !sameJson(value, rule.const))
        add(`expected ${JSON.stringify(rule.const)}`);
};

const checkEnum = (value, rule, { add }) => {
    if (rule.enum && !rule.enum.some((candidateValue) => sameJson(candidateValue, value)))
        add('value is outside the declared enum');
};

const checkPattern = (value, rule, { add }) => {
    if (rule.pattern && !new RegExp(rule.pattern, 'u').test(value))
        add(`does not match ${rule.pattern}`);
};

const hasDuplicates = (items) =>
    new Set(items.map((item) => JSON.stringify(item))).size !== items.length;

const checkUniqueItems = (value, rule, { add }) => {
    if (rule.uniqueItems && hasDuplicates(value)) add('items must be unique');
};

const checkItems = (value, rule, { nest, location }) => {
    if (rule.items)
        value.forEach((item, index) => nest(item, rule.items, `${location}[${index}]`));
};

const checkRequired = (value, rule, { add }) => {
    for (const required of rule.required ?? []) {
        if (!Object.hasOwn(value, required))
            add(`missing required property '${required}'`);
    }
};

const ownPropertyRule = (rule, key) =>
    rule.properties && Object.hasOwn(rule.properties, key)
        ? rule.properties[key]
        : undefined;

const checkProperty = (value, key, rule, { add, nest, location }) => {
    if (rule.propertyNames)
        nest(key, rule.propertyNames, `${location}.${key} (property name)`);
    const propertyRule = ownPropertyRule(rule, key);
    if (propertyRule === false) add(`property '${key}' is not allowed`);
    else if (propertyRule === true) return;
    else if (propertyRule) nest(value[key], propertyRule, `${location}.${key}`);
    else if (rule.additionalProperties === false) add(`unknown property '${key}'`);
    else if (isRecord(rule.additionalProperties))
        nest(value[key], rule.additionalProperties, `${location}.${key}`);
};

const checkProperties = (value, rule, check) => {
    for (const key of Object.keys(value)) checkProperty(value, key, rule, check);
};

const checkAllOf = (value, rule, { nest, location }) => {
    for (const nested of rule.allOf ?? []) nest(value, nested, location);
};

const checkConditional = (value, rule, { nest, passes, location }) => {
    if (!rule.if || !passes(value, rule.if)) return;
    if (rule.then) nest(value, rule.then, location);
};

const checkOneOf = (value, rule, { add, passes }) => {
    if (!rule.oneOf) return;
    const matches = rule.oneOf.filter((option) => passes(value, option)).length;
    if (matches !== 1) add(`must match exactly one alternative, matched ${matches}`);
};

/** Every supported keyword check in reporting order, each paired with the values it applies to. */
const KEYWORD_CHECKS = [
    [anyValue, checkConst],
    [anyValue, checkEnum],
    [isString, atLeast('minLength', CHARACTERS, lengthOf)],
    [isString, noMoreThan('maxLength', CHARACTERS, lengthOf)],
    [isString, checkPattern],
    [Array.isArray, atLeast('minItems', ITEMS, lengthOf)],
    [Array.isArray, noMoreThan('maxItems', ITEMS, lengthOf)],
    [Array.isArray, checkUniqueItems],
    [Array.isArray, checkItems],
    [isRecord, atLeast('minProperties', PROPERTIES, propertyCountOf)],
    [isRecord, noMoreThan('maxProperties', PROPERTIES, propertyCountOf)],
    [isRecord, checkRequired],
    [isRecord, checkProperties],
    [anyValue, checkAllOf],
    [anyValue, checkConditional],
    [anyValue, checkOneOf],
];

export const validateAgainstSchema = (candidate, schema) => {
    const validate = (value, rule, location = '$') => {
        if (rule.$ref)
            return validate(value, resolveReference(schema, rule.$ref), location);
        const problems = [];
        const check = {
            location,
            add: (message) => problems.push(`${location}: ${message}`),
            nest: (nestedValue, nestedRule, nestedLocation) =>
                problems.push(...validate(nestedValue, nestedRule, nestedLocation)),
            passes: (nestedValue, nestedRule) =>
                validate(nestedValue, nestedRule, location).length === 0,
        };
        if (rule.type && !matchesType(value, rule.type)) {
            check.add(`expected ${rule.type}, got ${valueType(value)}`);
            return problems;
        }
        for (const [applies, checkKeywords] of KEYWORD_CHECKS) {
            if (applies(value)) checkKeywords(value, rule, check);
        }
        return problems;
    };

    return validate(candidate, schema);
};
