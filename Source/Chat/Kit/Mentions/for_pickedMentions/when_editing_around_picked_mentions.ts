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

describe('when the first of two identical picked mentions is deleted with the caret where it was', () => {
    const first = { name: 'Alex' };
    const second = { name: 'Alex' };
    const rebased = rebasePickedMentions(
        [
            { start: 4, end: 9, candidate: first },
            { start: 10, end: 15, candidate: second },
        ],
        'ask @Alex @Alex ',
        'ask @Alex ',
        4,
    );

    it('should keep only the second mention, moved into place', () => {
        rebased.should.have.lengthOf(1);
        rebased[0].candidate.should.equal(second);
        rebased[0].start.should.equal(4);
    });
});

describe('when an edit cannot be told apart without the caret', () => {
    const first = { name: 'Alex' };
    const second = { name: 'Alex' };
    const rebased = rebasePickedMentions(
        [
            { start: 4, end: 9, candidate: first },
            { start: 10, end: 15, candidate: second },
        ],
        'ask @Alex @Alex ',
        'ask @Alex ',
    );

    it('should not keep a mention it cannot place with certainty', () =>
        rebased.should.have.lengthOf(0));
});

describe('when a whole picked mention is selected and replaced by identical text', () => {
    const rebased = rebasePickedMentions(
        [{ start: 0, end: 5, candidate: alex }],
        '@Alex ',
        '@Alex hi ',
        9,
        { start: 0, end: 6 },
    );

    it('should drop the mention', () => rebased.should.have.lengthOf(0));
});
