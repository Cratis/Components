// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getTypeScriptCompiler } from '../../scripts/lib/typescript-compiler.mjs';
import { checkInventory } from '../../scripts/lib/evidence-inventory.mjs';

const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const schemaPath = path.join(packageDir, 'schemas/ui-adapter.schema.json');
const readJson = (filePath, description) => {
    try {
        return JSON.parse(readFileSync(filePath, 'utf8'));
    } catch (error) {
        throw new Error(`Unable to read ${description} from '${filePath}'.`, {
            cause: error,
        });
    }
};
const fixturePaths = [
    'renderer/for_slot_types/slotTyping.fixture.ts',
    'renderer/for_slot_types/presentationTyping.fixture.ts',
].map((relativePath) => path.join(packageDir, relativePath));
const schema = readJson(schemaPath, 'renderer adapter schema');
const packageJson = readJson(
    path.join(packageDir, 'package.json'),
    'Components package manifest',
);

const valueType = (value) => {
    if (Array.isArray(value)) return 'array';
    if (value === null) return 'null';
    if (Number.isInteger(value)) return 'integer';
    return typeof value === 'object' ? 'object' : typeof value;
};

const sameJson = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const isObjectLike = (value) => typeof value === 'object' && value !== null;

const resolveReference = (reference) => {
    if (!reference.startsWith('#/'))
        throw new Error(`Unsupported schema reference '${reference}'.`);
    let current = schema;
    for (const encodedSegment of reference.slice(2).split('/')) {
        const segment = encodedSegment.replaceAll('~1', '/').replaceAll('~0', '~');
        if (!isObjectLike(current) || !Object.hasOwn(current, segment)) {
            throw new Error(`Unresolved schema reference '${reference}'.`);
        }
        current = current[segment];
    }
    return current;
};

/** Prefixes each message with the location it was found at. */
const problemsAt = (location, messages) =>
    messages.map((message) => `${location}: ${message}`);

const characterCount = { verb: 'have', unit: 'characters' };
const itemCount = { verb: 'contain', unit: 'items' };
const propertyCount = { verb: 'contain', unit: 'properties' };

/** Messages for a size that falls outside its optional `minimum`/`maximum` bounds. */
function sizeMessages(size, minimum, maximum, { verb, unit }) {
    const messages = [];
    if (minimum !== undefined && size < minimum)
        messages.push(`must ${verb} at least ${minimum} ${unit}`);
    if (maximum !== undefined && size > maximum)
        messages.push(`must ${verb} no more than ${maximum} ${unit}`);
    return messages;
}

/** `const` and `enum` messages, which apply to every value type. */
function valueMessages(candidate, rule) {
    const messages = [];
    if (Object.hasOwn(rule, 'const') && !sameJson(candidate, rule.const))
        messages.push(`expected ${JSON.stringify(rule.const)}`);
    if (rule.enum && !rule.enum.some((value) => sameJson(value, candidate)))
        messages.push('value is outside the declared enum');
    return messages;
}

function stringProblems(candidate, rule, location) {
    if (typeof candidate !== 'string') return [];
    const messages = sizeMessages(
        candidate.length,
        rule.minLength,
        rule.maxLength,
        characterCount,
    );
    if (rule.pattern && !new RegExp(rule.pattern, 'u').test(candidate))
        messages.push(`does not match ${rule.pattern}`);
    return problemsAt(location, messages);
}

const hasDuplicateItems = (items) =>
    new Set(items.map((item) => JSON.stringify(item))).size !== items.length;

function arrayProblems(candidate, rule, location) {
    if (!Array.isArray(candidate)) return [];
    const messages = sizeMessages(
        candidate.length,
        rule.minItems,
        rule.maxItems,
        itemCount,
    );
    if (rule.uniqueItems && hasDuplicateItems(candidate)) messages.push('items must be unique');
    const itemProblems = rule.items
        ? candidate.flatMap((item, index) =>
              validate(item, rule.items, `${location}[${index}]`),
          )
        : [];
    return [...problemsAt(location, messages), ...itemProblems];
}

const declaredPropertyRule = (rule, key) =>
    rule.properties && Object.hasOwn(rule.properties, key)
        ? rule.properties[key]
        : undefined;

/** Problems with one property's value, under its declared or additional-properties rule. */
function propertyValueProblems(candidate, rule, key, location) {
    const propertyRule = declaredPropertyRule(rule, key);
    if (propertyRule) return validate(candidate[key], propertyRule, `${location}.${key}`);
    if (rule.additionalProperties === false) return [`${location}: unknown property '${key}'`];
    if (isObjectLike(rule.additionalProperties))
        return validate(candidate[key], rule.additionalProperties, `${location}.${key}`);
    return [];
}

function propertyProblems(candidate, rule, key, location) {
    const nameProblems = rule.propertyNames
        ? validate(key, rule.propertyNames, `${location}.${key} (property name)`)
        : [];
    return [...nameProblems, ...propertyValueProblems(candidate, rule, key, location)];
}

function objectProblems(candidate, rule, location) {
    if (valueType(candidate) !== 'object') return [];
    const keys = Object.keys(candidate);
    const messages = [
        ...sizeMessages(
            keys.length,
            rule.minProperties,
            rule.maxProperties,
            propertyCount,
        ),
        ...(rule.required ?? [])
            .filter((required) => !Object.hasOwn(candidate, required))
            .map((required) => `missing required property '${required}'`),
    ];
    return [
        ...problemsAt(location, messages),
        ...keys.flatMap((key) => propertyProblems(candidate, rule, key, location)),
    ];
}

function conditionalProblems(candidate, rule, location) {
    if (!rule.if) return [];
    const conditionHolds = validate(candidate, rule.if, location).length === 0;
    return conditionHolds && rule.then ? validate(candidate, rule.then, location) : [];
}

function oneOfProblems(candidate, rule, location) {
    if (!rule.oneOf) return [];
    const matches = rule.oneOf.filter(
        (option) => validate(candidate, option, location).length === 0,
    ).length;
    return matches === 1
        ? []
        : [`${location}: must match exactly one alternative, matched ${matches}`];
}

function validate(candidate, rule, location = '$') {
    if (rule.$ref) return validate(candidate, resolveReference(rule.$ref), location);
    if (rule.type && valueType(candidate) !== rule.type)
        return [`${location}: expected ${rule.type}, got ${valueType(candidate)}`];
    return [
        ...problemsAt(location, valueMessages(candidate, rule)),
        ...stringProblems(candidate, rule, location),
        ...arrayProblems(candidate, rule, location),
        ...objectProblems(candidate, rule, location),
        ...(rule.allOf ?? []).flatMap((nested) => validate(candidate, nested, location)),
        ...conditionalProblems(candidate, rule, location),
        ...oneOfProblems(candidate, rule, location),
    ];
}

const validManifest = {
    kind: 'ui-adapter',
    id: 'future-suite',
    displayName: 'Future Suite',
    abi: '^1',
    level: 'full',
    profile: 'basic-controls/v1',
    category: 'styled-suite',
    entry: './dist/esm/index.js',
    export: 'FutureSuite',
    slots: ['common.button', 'future.widget'],
    modes: { 'common.button': 'presentation', 'future.widget': 'atomic' },
    capabilities: ['slot.render', 'parts.passthrough', 'ssr.staticRender'],
    ssr: 'safe',
    a11y: { axeProfile: 'wcag22aa', evidence: './CONFORMANCE.md' },
    license: { spdx: 'MIT', requiresKey: false },
    upstream: { '@future/ui': '>=2 <3' },
};

const validProblems = validate(validManifest, schema);
if (validProblems.length > 0) {
    console.error(
        `Valid renderer manifest failed schema validation:\n- ${validProblems.join('\n- ')}`,
    );
    process.exit(1);
}

const inheritedKindManifest = Object.setPrototypeOf(
    Object.fromEntries(Object.entries(validManifest).filter(([key]) => key !== 'kind')),
    { kind: 'ui-adapter' },
);
const invalidManifests = [
    { ...validManifest, level: 'unknown' },
    { ...validManifest, unexpected: true },
    { ...validManifest, constructor: 'unexpected' },
    inheritedKindManifest,
    { ...validManifest, upstream: { '@future/ui': '*' } },
    { ...validManifest, modes: { 'common.button': 'hybrid' } },
    { ...validManifest, license: { spdx: 'Proprietary', requiresKey: true } },
];
for (const invalid of invalidManifests) {
    if (validate(invalid, schema).length === 0) {
        console.error(
            `Invalid renderer manifest unexpectedly passed: ${JSON.stringify(invalid)}`,
        );
        process.exit(1);
    }
}
const builtInMetadataProblems = validate(packageJson.cratis, schema);
if (builtInMetadataProblems.length > 0) {
    console.error(
        `Built-in renderer package metadata failed schema validation:\n- ${builtInMetadataProblems.join('\n- ')}`,
    );
    process.exit(1);
}
if (
    packageJson.cratis.slots.length === 0 ||
    JSON.stringify([...packageJson.cratis.slots].sort()) !== JSON.stringify(Object.keys(packageJson.cratis.modes).sort()) ||
    !packageJson.cratis.entry.includes('/renderer/builtin/')
) {
    console.error(
        'Built-in renderer metadata must describe its complete slot/mode set at the opt-in subpath.',
    );
    process.exit(1);
}
checkInventory(path.join(packageDir, 'scripts/renderer-slots-inventory.json'), {
    builtInSlots: packageJson.cratis.slots,
    atomicSlots: Object.entries(packageJson.cratis.modes).filter(([, mode]) => mode === 'atomic').map(([slot]) => slot),
    presentationSlots: Object.entries(packageJson.cratis.modes).filter(([, mode]) => mode === 'presentation').map(([slot]) => slot),
}, 'yarn generate-inventories', process.argv.includes('--update'));
console.log(
    'Renderer metadata schema accepts the built-in/static fixtures and rejects invalid manifests.',
);

const { path: tsc } = getTypeScriptCompiler();
const typeCheck = spawnSync(
    process.execPath,
    [
        tsc,
        '--ignoreConfig',
        '--noEmit',
        '--strict',
        '--skipLibCheck',
        'true',
        '--target',
        'ES2022',
        '--module',
        'ESNext',
        '--moduleResolution',
        'bundler',
        '--jsx',
        'react-jsx',
        '--lib',
        'ESNext,DOM,DOM.Iterable',
        ...fixturePaths,
    ],
    { cwd: packageDir, encoding: 'utf8', timeout: 120_000 },
);
if (typeCheck.status !== 0) {
    console.error(
        `Renderer slot typing fixture failed:\n${typeCheck.stdout}${typeCheck.stderr}`,
    );
    process.exit(1);
}
console.log('Renderer slot typing fixtures compile under strict TypeScript.');

const atomicFacadeFiles = [
    'Common/Tooltip.tsx',
    'Common/DatePickerInput.tsx',
    'Dropdown/Dropdown.tsx',
    'Dialogs/Dialog.tsx',
    'DataTables/TablePaginator.tsx',
];
for (const relative of atomicFacadeFiles) {
    const source = readFileSync(path.join(packageDir, relative), 'utf8');
    if (!source.includes("mode: 'atomic'") || !source.includes('Object.freeze({')) {
        console.error(
            `Atomic facade '${relative}' must own a frozen local atomic declaration.`,
        );
        process.exit(1);
    }
}

const overlayImplementationFiles = [
    'Common/TooltipImplementation.tsx',
    'Common/DatePickerInputImplementation.tsx',
    'Dropdown/DropdownImplementation.tsx',
    'Dialogs/DialogShells.tsx',
];
for (const relative of overlayImplementationFiles) {
    const source = readFileSync(path.join(packageDir, relative), 'utf8');
    if (
        !source.includes("from 'react-aria'") ||
        !(
            source.includes('getContainer={overlayEnvironment.getContainer}') ||
            source.includes('getContainer={props.portalContainer}')
        )
    ) {
        console.error(
            `Atomic overlay implementation '${relative}' must use the local overlay-environment callback through UNSAFE_PortalProvider.`,
        );
        process.exit(1);
    }
    if (source.includes('UNSTABLE_portalContainer')) {
        console.error(
            `Atomic overlay implementation '${relative}' must not use deprecated per-component portal containers.`,
        );
        process.exit(1);
    }
}
console.log('Atomic facades and local overlay ownership satisfy E2 source contracts.');

const ssrScript = `
delete globalThis.document;
const renderer = await import('@cratis/components/renderer');
if (renderer.unstable_defaultOverlayEnvironment.getContainer() !== null) {
    throw new Error('Default overlay environment must return null without document.');
}
if ('unstable_cratisBuiltIn' in renderer) {
    throw new Error('The lean renderer subpath must not expose the built-in implementation graph.');
}
const builtin = await import('@cratis/components/renderer/builtin');
if (Object.keys(builtin).join(',') !== 'unstable_cratisBuiltIn') {
    throw new Error('The built-in subpath must export only unstable_cratisBuiltIn.');
}
const library = builtin.unstable_cratisBuiltIn;
if (!Object.isFrozen(library) || !Object.isFrozen(library.slots) ||
    JSON.stringify(Object.keys(library.slots).sort()) !== ${JSON.stringify(JSON.stringify([...packageJson.cratis.slots].sort()))}) {
    throw new Error('The built-in manifest and complete metadata-declared slot table must be frozen.');
}
`;
const ssrImport = spawnSync(
    process.execPath,
    ['--input-type=module', '--eval', ssrScript],
    { cwd: packageDir, encoding: 'utf8', timeout: 120_000 },
);
if (ssrImport.status !== 0) {
    console.error(`Renderer SSR import failed:\n${ssrImport.stdout}${ssrImport.stderr}`);
    process.exit(1);
}
console.log(
    'Renderer subpath imports with document undefined and defers DOM access until invocation.',
);
