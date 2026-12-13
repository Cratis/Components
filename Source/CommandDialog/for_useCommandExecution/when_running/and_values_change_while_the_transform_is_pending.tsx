// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import { afterEach, beforeEach, describe, it } from 'vitest';
import * as submission from '../given/a_submission';

describe('when the form values change while an async transform is pending', () => {
    let resolveTransform!: (values: typeof submission.command) => void;
    let outcome: unknown = 'pending';
    const transform = () => new Promise<typeof submission.command>(resolve => { resolveTransform = resolve; });

    beforeEach(async () => {
        await submission.mount({ transform, version: 1 });
        await act(async () => { void submission.run().then(result => { outcome = result; }); });
        await submission.rerender({ transform, version: 2 });
        await act(async () => resolveTransform({ ...submission.command, name: 'Transformed from the earlier values' }));
    });
    afterEach(submission.unmount);

    it('should not write the stale transform result over the newer values', () => { submission.setCommandValues.mock.calls.length.should.equal(0); });
    it('should not execute the command', () => { submission.execute.mock.calls.length.should.equal(0); });
    it('should end the submission without a result', () => { (outcome === undefined).should.equal(true); });
    it('should no longer be busy', () => { submission.isBusy.should.equal(false); });
});

describe('when the form values stay the same while an async transform is pending', () => {
    let resolveTransform!: (values: typeof submission.command) => void;
    const transformed = { ...submission.command, name: 'Transformed' };
    const transform = () => new Promise<typeof submission.command>(resolve => { resolveTransform = resolve; });

    beforeEach(async () => {
        await submission.mount({ transform, version: 1 });
        await act(async () => { void submission.run(); });
        await submission.rerender({ transform, version: 1 });
        await act(async () => resolveTransform(transformed));
    });
    afterEach(submission.unmount);

    it('should write only the transformed command values', () => { submission.setCommandValues.mock.calls[0][0].should.deep.equal({ name: 'Transformed' }); });
    it('should execute the command', () => { submission.execute.mock.calls.length.should.equal(1); });
});

describe('when the live command is edited before the version moves while an async transform is pending', () => {
    let resolveTransform!: (values: typeof submission.command) => void;
    const transform = () => new Promise<typeof submission.command>(resolve => { resolveTransform = resolve; });

    beforeEach(async () => {
        await submission.mount({ transform, version: 1 });
        await act(async () => { void submission.run(); });
        submission.command.name = 'Edited meanwhile';
        await act(async () => resolveTransform({ ...submission.command, name: 'Transformed from the earlier values' }));
    });
    afterEach(async () => { submission.command.name = 'Example'; await submission.unmount(); });

    it('should not write the stale transform result', () => { submission.setCommandValues.mock.calls.length.should.equal(0); });
    it('should not execute the command', () => { submission.execute.mock.calls.length.should.equal(0); });
    it('should no longer be busy', () => { submission.isBusy.should.equal(false); });
});

describe('when the transform mutates its argument in place', () => {
    let received: typeof submission.command;

    beforeEach(async () => {
        await submission.mount({
            transform: (values: typeof submission.command) => { received = values; values.name = 'Mutated by the transform'; return values; },
        });
        await act(async () => { await submission.run(); });
    });
    afterEach(async () => { submission.command.name = 'Example'; await submission.unmount(); });

    it('should receive a copy rather than the live command', () => { (received === submission.command).should.equal(false); });
    it('should leave the live command untouched', () => { submission.command.name.should.equal('Example'); });
    it('should apply the transformed copy', () => { submission.setCommandValues.mock.calls[0][0].name.should.equal('Mutated by the transform'); });
});
