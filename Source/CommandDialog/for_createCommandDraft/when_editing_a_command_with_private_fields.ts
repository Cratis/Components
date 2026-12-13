// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { beforeEach, describe, it } from 'vitest';
import { createCommandDraft } from '../commandValuesUnchanged';

class SampleCommand {
    readonly propertyDescriptors = [{ name: 'details' }];
    #details = { labels: ['Default'] };

    get details() { return this.#details; }
    set details(value: { labels: string[] }) { this.#details = value; }
}

describe('when editing a command with private fields in a draft', () => {
    let command: SampleCommand;
    let draft: SampleCommand;

    beforeEach(() => {
        command = new SampleCommand();
        command.details = { labels: ['Original'] };

        draft = createCommandDraft(command);
        draft.details.labels.push('Added');
        draft.details = { labels: [...draft.details.labels, 'Edited'] };
    });

    it('should let the draft edit the current value through the command accessors', () =>
        draft.details.labels.should.deep.equal(['Original', 'Added', 'Edited']));
    it('should leave the live command unchanged', () => command.details.labels.should.deep.equal(['Original']));
});
