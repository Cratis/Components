// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { resolveMentions } from '../pickedMentions';

const firstAlex = { id: 'alex-1', name: 'Alex' };
const secondAlex = { id: 'alex-2', name: 'Alex' };
const scout = { id: 'scout', name: 'Scout' };
const identify = (candidate: { id: string }) => candidate.id;

describe('when the second of two candidates with the same name was picked', () => {
    const mentioned = resolveMentions(
        'ask @Alex ',
        [{ start: 4, end: 9, candidate: secondAlex }],
        [firstAlex, secondAlex],
        identify,
    );

    it('should resolve to the picked candidate only', () => {
        mentioned.should.have.lengthOf(1);
        mentioned[0].id.should.equal('alex-2');
    });
});

describe('when an ambiguous name is typed by hand', () => {
    const mentioned = resolveMentions('ask @Alex ', [], [firstAlex, secondAlex], identify);

    it('should leave it unresolved', () => mentioned.should.have.lengthOf(0));
});

describe('when an unambiguous name is typed by hand next to a picked mention', () => {
    const mentioned = resolveMentions(
        '@Scout and @Alex ',
        [{ start: 11, end: 16, candidate: secondAlex }],
        [firstAlex, secondAlex, scout],
        identify,
    );

    it('should resolve both in order of appearance', () =>
        mentioned.map(identify).should.deep.equal(['scout', 'alex-2']));
});

describe('when the text under a picked mention was changed', () => {
    const mentioned = resolveMentions(
        'ask @Alexander ',
        [{ start: 4, end: 9, candidate: secondAlex }],
        [firstAlex, secondAlex],
        identify,
    );

    it('should not count the mention', () => mentioned.should.have.lengthOf(0));
});
