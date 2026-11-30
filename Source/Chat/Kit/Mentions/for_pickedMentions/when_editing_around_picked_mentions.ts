// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { rebasePickedMentions } from '../pickedMentions';

const alex = { name: 'Alex' };
const pick = { start: 6, end: 11, candidate: alex };

describe('when text is typed before a picked mention', () => {
    const [moved] = rebasePickedMentions([pick], 'hello @Alex ', 'oh hello @Alex ');

    it('should move the mention along with its text', () => {
        moved.start.should.equal(9);
        moved.end.should.equal(14);
    });
});

describe('when text is typed after a picked mention', () => {
    const [kept] = rebasePickedMentions([pick], 'hello @Alex ', 'hello @Alex there');

    it('should leave the mention where it is', () => {
        kept.start.should.equal(6);
        kept.end.should.equal(11);
    });
});

describe('when the picked mention is edited inside', () => {
    const rebased = rebasePickedMentions([pick], 'hello @Alex ', 'hello @Alx ');

    it('should drop the mention', () => rebased.should.have.lengthOf(0));
});

describe('when a picked mention is deleted along with text before it', () => {
    const rebased = rebasePickedMentions([pick], 'hello @Alex ', 'hel');

    it('should drop the mention', () => rebased.should.have.lengthOf(0));
});
