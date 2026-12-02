// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.
// @vitest-environment jsdom

import { act } from 'react';
import { afterEach, beforeEach, describe, it } from 'vitest';
import type { ICommandResult } from '@cratis/arc/commands';
import * as submission from '../given/a_submission';

type Guard = () => boolean | Promise<boolean>;

describe.each([
    ['without a guard', undefined, true],
    ['with a guard that approves', () => true, true],
    ['with a guard that approves asynchronously', () => Promise.resolve(true), true],
    ['with a guard that declines', () => false, false],
    // SAFETY: JavaScript callers can return a truthy value that is not `true`; only `true` approves.
    ['with a guard that answers with a truthy value other than true', () => 'yes' as unknown as boolean, false],
] as [string, Guard | undefined, boolean][])('when running %s', (_description, guard, executes) => {
    let result: ICommandResult<object> | undefined;
    beforeEach(async () => {
        await submission.mount({ guard });
        await act(async () => { result = await submission.run(); });
    });
    afterEach(submission.unmount);
    it('should execute only when approved', () => { submission.execute.mock.calls.length.should.equal(executes ? 1 : 0); });
    it('should return the command result only when executed', () => { (result === submission.success).should.equal(executes); });
    it('should not report an exception', () => { submission.onException.mock.calls.length.should.equal(0); });
    it('should release busy', () => { submission.isBusy.should.equal(false); });
});
