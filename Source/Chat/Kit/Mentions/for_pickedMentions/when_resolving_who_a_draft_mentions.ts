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

describe('when the space after a picked mention was deleted so a word follows', () => {
    const mentioned = resolveMentions(
        'ask @Alexfoo',
        [{ start: 4, end: 9, candidate: secondAlex }],
        [firstAlex, secondAlex],
        identify,
    );

    it('should not count the mention', () => mentioned.should.have.lengthOf(0));
});

describe('when text was typed directly before a picked mention', () => {
    const mentioned = resolveMentions(
        'ask x@Alex ',
        [{ start: 5, end: 10, candidate: secondAlex }],
        [firstAlex, secondAlex],
        identify,
    );

    it('should not count the mention', () => mentioned.should.have.lengthOf(0));
});

describe('when the longest typed name is ambiguous but a shorter name is not', () => {
    const smithOne = { id: 'smith-1', name: 'Alex Smith' };
    const smithTwo = { id: 'smith-2', name: 'Alex Smith' };
    const alex = { id: 'alex', name: 'Alex' };
    const mentioned = resolveMentions('ping @Alex Smith ', [], [smithOne, smithTwo, alex], identify);

    it('should leave it unresolved instead of falling back to the shorter name', () =>
        mentioned.should.have.lengthOf(0));
});

describe('when a picked mention is followed directly by an accented letter', () => {
    const mentioned = resolveMentions(
        'ask @Alexé',
        [{ start: 4, end: 9, candidate: secondAlex }],
        [firstAlex, secondAlex],
        identify,
    );

    it('should not count the mention', () => mentioned.should.have.lengthOf(0));
});

describe('when a typed name is followed directly by an accented letter', () => {
    const mentioned = resolveMentions('ask @Scouté', [], [scout], identify);

    it('should not count the mention', () => mentioned.should.have.lengthOf(0));
});

describe.each([
    ['a letter', 'ask @Alex\u{10400}'],
    ['a digit', 'ask @Alex\u{1D7D9}'],
])('when a picked mention is followed by %s outside the Basic Multilingual Plane', (_kind, text) => {
    const mentioned = resolveMentions(
        text,
        [{ start: 4, end: 9, candidate: secondAlex }],
        [firstAlex, secondAlex, scout],
        identify,
    );

    it('should not count the mention', () => mentioned.should.have.lengthOf(0));
});

describe('when a typed name is followed by a letter outside the Basic Multilingual Plane', () => {
    const mentioned = resolveMentions('ask @Scout\u{10400}', [], [scout], identify);

    it('should not count the mention', () => mentioned.should.have.lengthOf(0));
});
