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
    const [kept] = rebasePickedMentions([pick], 'hello @Alex ', 'hello @Alex there', 17, {
        start: 12,
        end: 12,
    });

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

describe('when a whole picked mention is selected and replaced by the very same text', () => {
    const rebased = rebasePickedMentions(
        [{ start: 0, end: 5, candidate: alex }],
        '@Alex ',
        '@Alex ',
        5,
        { start: 0, end: 5 },
    );

    it('should drop the mention', () => rebased.should.have.lengthOf(0));
});

describe.each([
    ['longer text', '@Alex hi ', 9],
    ['the very same text', '@Alex ', 6],
])('when a whole picked mention is replaced by %s and the selection is not known', (_kind, after, caret) => {
    const rebased = rebasePickedMentions(
        [{ start: 0, end: 5, candidate: alex }],
        '@Alex ',
        after,
        caret,
    );

    it('should drop the mention', () => rebased.should.have.lengthOf(0));
});

describe('when the selection is not known and a picked mention sits after the edit', () => {
    const rebased = rebasePickedMentions([pick], 'hello @Alex ', 'oh hello @Alex ', 3);

    it('should keep the mention, moved along with its text', () => {
        rebased.should.have.lengthOf(1);
        rebased[0].start.should.equal(9);
    });
});

describe.each([
    ['the character before the caret is deleted', 'hello @Alex hi', 'hello @Alex h', 13, 14],
    ['the character after the caret is deleted', 'hello @Alex hi', 'hello @Alex i', 12, 12],
    ['a composition before the caret is committed', 'hello @Alex ni', 'hello @Alex \u4F60', 13, 14],
])('when %s after a picked mention', (_kind, before, after, caret, caretBefore) => {
    const rebased = rebasePickedMentions([pick], before, after, caret, {
        start: caretBefore,
        end: caretBefore,
    });

    it('should leave the mention where it is', () => {
        rebased.should.have.lengthOf(1);
        rebased[0].start.should.equal(6);
    });
});

describe('when the character before the caret is deleted out of a picked mention', () => {
    const rebased = rebasePickedMentions([pick], 'hello @Alex', 'hello @Ale', 10, {
        start: 11,
        end: 11,
    });

    it('should drop the mention', () => rebased.should.have.lengthOf(0));
});
