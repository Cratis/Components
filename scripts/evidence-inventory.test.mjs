// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { checkInventory, inventoryBytes, inventoryDifferences, normalizeInventory } from './lib/evidence-inventory.mjs';
import { discoverAdapterPackages } from '../Storybook/scripts/lib/adapter-inventory.mjs';
import { verifyRendererOptions } from '../Storybook/scripts/lib/renderer-options.mjs';

test('when an identity disappears the inventory names the missing identity', () => {
    assert.deepEqual(inventoryDifferences({ stories: ['a', 'b'] }, { stories: ['a'] }), ['missing stories: b']);
});

test('when an identity appears the inventory names the added identity', () => {
    assert.deepEqual(inventoryDifferences({ stories: ['a'] }, { stories: ['a', 'b'] }), ['added stories: b']);
});

test('when an inventory changes the verifier reports every missing and added identity with its update command', () => {
    const directory = mkdtempSync(path.join(os.tmpdir(), 'cratis-evidence-inventory-'));
    try {
        const snapshot = path.join(directory, 'inventory.json');
        writeFileSync(snapshot, inventoryBytes({ stories: ['a', 'b'], modules: ['before'] }));
        assert.throws(() => checkInventory(snapshot, { stories: ['a', 'c'], modules: ['after'] }, 'yarn generate-inventories'), error =>
            ['missing stories: b', 'added stories: c', 'missing modules: before', 'added modules: after', 'yarn generate-inventories'].every(value => error.message.includes(value)));
        checkInventory(snapshot, { stories: ['c', 'a'], modules: ['after'] }, 'yarn generate-inventories', true);
        assert.equal(readFileSync(snapshot, 'utf8'), inventoryBytes({ stories: ['a', 'c'], modules: ['after'] }));
        checkInventory(snapshot, { stories: ['a', 'c'], modules: ['after'] }, 'yarn generate-inventories');
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
});

test('when metadata and manager labels drift together the reviewed renderer options still fail', () => {
    const repositoryRoot = path.resolve(import.meta.dirname, '..');
    const snapshot = JSON.parse(readFileSync(path.join(repositoryRoot, 'Storybook/scripts/renderer-inventory.json'), 'utf8'));
    const currentAdapters = discoverAdapterPackages(repositoryRoot).adapters;
    const currentOptions = currentAdapters.map(adapter => ({
        id: adapter.metadata.id,
        label: adapter.metadata.displayName,
    }));
    assert.doesNotThrow(() => verifyRendererOptions(currentOptions, currentAdapters, snapshot));
    const adapters = currentAdapters.map(adapter => ({
        metadata: {
            ...adapter.metadata,
            displayName: adapter.metadata.id === 'cratis-primereact10'
                ? 'Changed PrimeReact 10 renderer'
                : adapter.metadata.displayName,
        },
    }));
    const renderedOptions = adapters.map(adapter => ({
        id: adapter.metadata.id,
        label: adapter.metadata.displayName,
    }));
    assert.throws(() => verifyRendererOptions(renderedOptions, adapters, snapshot), error =>
        error.message.includes('cratis-primereact10: Cratis PrimeReact 10 renderer') &&
        error.message.includes('cratis-primereact10: Changed PrimeReact 10 renderer') &&
        error.message.includes('yarn generate-inventories'));
});

test('when duplicate identities are generated the verifier fails instead of dropping them', () => {
    assert.throws(() => inventoryBytes({ stories: ['a', 'a'] }), /Duplicate identity/);
});

test('normalizing sorts groups and identities and rejects malformed groups', () => {
    assert.equal(JSON.stringify(normalizeInventory({ b: ['z', 'a'], a: [] })), '{"a":[],"b":["a","z"]}');
    for (const invalid of [{ g: 'a' }, { g: [''] }, { g: [1] }, { g: null }]) {
        assert.throws(() => normalizeInventory(invalid), /Invalid inventory group 'g': expected nonempty string identities\./);
    }
    assert.throws(() => normalizeInventory({ g: ['a', 'a'] }), /Duplicate identity in inventory group 'g'\./);
});

test('inventory differences cover groups present on only one side', () => {
    assert.deepEqual(inventoryDifferences({ old: ['a'] }, { fresh: ['b'] }), ['added fresh: b', 'missing old: a']);
    assert.deepEqual(inventoryDifferences({ g: ['a'] }, { g: ['a'] }), []);
});

const withSnapshot = (contents, action) => {
    const directory = mkdtempSync(path.join(os.tmpdir(), 'cratis-evidence-inventory-'));
    try {
        const snapshot = path.join(directory, 'inventory.json');
        if (contents !== undefined) writeFileSync(snapshot, contents);
        action(snapshot);
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
};

test('an unreadable snapshot is reported with the update command', () => {
    withSnapshot(undefined, snapshot => {
        assert.throws(() => checkInventory(snapshot, { g: ['a'] }, 'yarn fix'), error =>
            error.message.startsWith(`Cannot read inventory ${snapshot}: `) && error.message.endsWith('. Run yarn fix.'));
    });
});

test('a malformed snapshot is reported with the update command', () => {
    for (const contents of ['{bad', '[]', 'null', '5']) {
        withSnapshot(contents, snapshot => {
            assert.throws(() => checkInventory(snapshot, { g: ['a'] }, 'yarn fix'), error =>
                error.message.startsWith(`Invalid inventory ${snapshot}: `) && error.message.endsWith('. Run yarn fix.'));
        });
    }
    withSnapshot('[]', snapshot => {
        assert.throws(() => checkInventory(snapshot, {}, 'yarn fix'), /Invalid inventory .*: Expected an object of identity arrays\./);
    });
});

test('an invalid snapshot group is reported with the snapshot path and the regenerate command', () => {
    withSnapshot('{"g":"a"}', snapshot => {
        assert.throws(() => checkInventory(snapshot, { g: ['a'] }, 'yarn fix'), error =>
            error.message === `Invalid inventory ${snapshot}: Invalid inventory group 'g': expected nonempty string identities. Run yarn fix.`);
    });
});

test('a formatting-only drift is reported without identity differences', () => {
    withSnapshot('{"g":["a"]}', snapshot => {
        assert.throws(() => checkInventory(snapshot, { g: ['a'] }, 'yarn fix'), error =>
            error.message === `Inventory ${snapshot} differs from the generated evidence:\n- snapshot formatting differs from the deterministic generator\nRun yarn fix and review the snapshot diff.`);
    });
});

test('updating writes the deterministic snapshot and reports it', () => {
    withSnapshot(undefined, snapshot => {
        const logged = [];
        const original = console.log;
        console.log = message => logged.push(message);
        try {
            checkInventory(snapshot, { g: ['b', 'a'] }, 'yarn fix', true);
        } finally {
            console.log = original;
        }
        assert.deepEqual(logged, [`Updated ${snapshot}`]);
        assert.equal(readFileSync(snapshot, 'utf8'), '{\n    "g": [\n        "a",\n        "b"\n    ]\n}\n');
    });
});
