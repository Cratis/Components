// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import type { ComposedRef } from 'storybook/manager-api';
import { describe, it } from 'vitest';
import {
    canonicalRendererStoryId,
    resolveRendererSelection,
} from '../manager/renderer-navigation';

type EntryType = 'story' | 'docs' | 'component' | 'group';

const targetWith = (entries: ReadonlyArray<readonly [id: string, type: EntryType]>) =>
    ({
        id: 'target',
        url: './target',
        previewInitialized: true,
        index: Object.fromEntries(entries.map(([id, type]) => [id, { id, type }])),
    }) as unknown as ComposedRef;

const lazyTarget = {
    id: 'target',
    url: './target',
    previewInitialized: false,
} as ComposedRef;

describe('when canonicalizing a renderer story id', () => {
    it.each([
        {
            refId: 'cratis-mui',
            storyId: 'cratis-mui_common-button--label',
            expected: 'common-button--label',
        },
        {
            refId: 'cratis-mui',
            storyId: 'common-button--label',
            expected: 'common-button--label',
        },
        {
            refId: 'cratis-mui',
            storyId: 'cratis-muicommon-button--label',
            expected: 'cratis-muicommon-button--label',
        },
        { refId: 'cratis-mui', storyId: 'cratis-mui_', expected: '' },
        {
            refId: '',
            storyId: '_common-button--label',
            expected: '_common-button--label',
        },
        {
            refId: undefined,
            storyId: 'cratis-mui_common-button--label',
            expected: 'cratis-mui_common-button--label',
        },
    ])(
        'should turn $storyId under ref $refId into $expected',
        ({ refId, storyId, expected }) => {
            canonicalRendererStoryId(storyId, refId).should.equal(expected);
        },
    );
});

describe('when resolving a renderer selection without a target', () => {
    it('should select nothing', () =>
        (
            resolveRendererSelection(
                'common-button--label',
                'story',
                'cratis-mui',
                undefined,
            ) === undefined
        ).should.be.true);
});

describe('when resolving a renderer selection for a target still loading its index', () => {
    it('should preserve the story id and the view mode as requested', () =>
        resolveRendererSelection(
            'common-button--label',
            'settings',
            'cratis-mui',
            lazyTarget,
        )!.should.deep.equal({
            refId: 'cratis-mui',
            storyId: 'common-button--label',
            viewMode: 'settings',
            preserved: true,
        }));
});

describe('when resolving a renderer selection the target contains', () => {
    it.each([
        { type: 'story' as const, viewMode: 'story' },
        { type: 'docs' as const, viewMode: 'docs' },
        { type: 'docs' as const, viewMode: 'story' },
        { type: 'story' as const, viewMode: 'docs' },
    ])(
        'should preserve a $type entry for the $viewMode view mode as requested',
        ({ type, viewMode }) => {
            resolveRendererSelection(
                'common-button--label',
                viewMode,
                'cratis-mui',
                targetWith([
                    ['other--first', 'story'],
                    ['common-button--label', type],
                ]),
            )!.should.deep.equal({
                refId: 'cratis-mui',
                storyId: 'common-button--label',
                viewMode,
                preserved: true,
            });
        },
    );
});

describe('when resolving a renderer selection the target does not contain', () => {
    it.each([
        {
            scenario: 'the first story for the story view mode',
            viewMode: 'story',
            entries: [
                ['intro--docs', 'docs'],
                ['first--story', 'story'],
                ['second--story', 'story'],
            ] as const,
            expected: { storyId: 'first--story', viewMode: 'story' },
        },
        {
            scenario: 'the first docs entry for the docs view mode',
            viewMode: 'docs',
            entries: [
                ['first--story', 'story'],
                ['intro--docs', 'docs'],
                ['other--docs', 'docs'],
            ] as const,
            expected: { storyId: 'intro--docs', viewMode: 'docs' },
        },
        {
            scenario:
                'the first story for the docs view mode when the target has no docs',
            viewMode: 'docs',
            entries: [
                ['group', 'group'],
                ['first--story', 'story'],
            ] as const,
            expected: { storyId: 'first--story', viewMode: 'story' },
        },
        {
            scenario: 'the first story for any other view mode',
            viewMode: 'settings',
            entries: [
                ['intro--docs', 'docs'],
                ['first--story', 'story'],
            ] as const,
            expected: { storyId: 'first--story', viewMode: 'story' },
        },
    ])('should fall back to $scenario', ({ viewMode, entries, expected }) => {
        resolveRendererSelection(
            'removed--story',
            viewMode,
            'cratis-mui',
            targetWith(entries),
        )!.should.deep.equal({
            refId: 'cratis-mui',
            ...expected,
            preserved: false,
        });
    });

    it('should fall back when the id names an entry that is neither a story nor docs', () =>
        resolveRendererSelection(
            'common-button',
            'story',
            'cratis-mui',
            targetWith([
                ['common-button', 'component'],
                ['common-button--label', 'story'],
            ]),
        )!.should.deep.equal({
            refId: 'cratis-mui',
            storyId: 'common-button--label',
            viewMode: 'story',
            preserved: false,
        }));

    it('should select nothing for the story view mode when the target has only docs', () =>
        (
            resolveRendererSelection(
                'removed--story',
                'story',
                'cratis-mui',
                targetWith([['intro--docs', 'docs']]),
            ) === undefined
        ).should.be.true);

    it('should select nothing when the target has no stories or docs', () =>
        (
            resolveRendererSelection(
                'removed--story',
                'docs',
                'cratis-mui',
                targetWith([['group', 'group']]),
            ) === undefined
        ).should.be.true);
});
