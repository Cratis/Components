// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import type { TextareaHTMLAttributes } from 'react';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_text_area_implementation } from './given/a_text_area_implementation';

let context: a_text_area_implementation;

beforeEach(() => {
    context = new a_text_area_implementation();
});
afterEach(() => context.unmount());

const partRoot = (root: Record<string, unknown>) => root as TextareaHTMLAttributes<HTMLTextAreaElement>;

describe('when rendering without any props', () => {
    beforeEach(() => context.render());

    it('should forward the ref to the textarea', () => {
        (context.ref.current === context.textArea).should.equal(true);
    });

    it('should mark the root part', () => {
        context.attribute('data-cratis-part')!.should.equal('root');
    });

    it('should not expose any state', () => {
        (context.attribute('data-disabled') === null).should.equal(true);
        (context.attribute('data-invalid') === null).should.equal(true);
        (context.attribute('data-readonly') === null).should.equal(true);
        (context.attribute('aria-invalid') === null).should.equal(true);
    });
});

describe('when the root part sets a part marker and other attributes', () => {
    beforeEach(() => context.render({
        pt: { root: partRoot({ 'data-cratis-part': 'other', 'data-testid': 'from-part', placeholder: 'Part', rows: 7 }) },
    }));

    it('should keep its own part marker', () => {
        context.attribute('data-cratis-part')!.should.equal('root');
    });

    it('should apply the other part attributes', () => {
        context.attribute('data-testid')!.should.equal('from-part');
        context.attribute('placeholder')!.should.equal('Part');
        context.textArea.rows.should.equal(7);
    });
});

describe('when both the root part and the native props set an attribute', () => {
    beforeEach(() => context.render({ placeholder: 'Own', rows: 3, pt: { root: { placeholder: 'Part', rows: 9 } } }));

    it('should use the native props', () => {
        context.attribute('placeholder')!.should.equal('Own');
        context.textArea.rows.should.equal(3);
    });
});

describe.each([
    { name: 'no extra class names', part: undefined, own: undefined, expected: ['cratis-text-area'] },
    { name: 'a part class name', part: 'part-class', own: undefined, expected: ['cratis-text-area', 'part-class'] },
    { name: 'its own class name', part: undefined, own: 'own-class', expected: ['cratis-text-area', 'own-class'] },
    { name: 'part and own class names', part: 'part-class', own: 'own-class', expected: ['cratis-text-area', 'part-class', 'own-class'] },
    { name: 'empty class names', part: '', own: '', expected: ['cratis-text-area'] },
])('when rendering with $name', ({ part, own, expected }) => {
    beforeEach(() => context.render({ className: own, pt: { root: { className: part } } }));

    it('should combine the component, part and own class names in order', () => {
        context.attribute('class')!.split(' ').should.deep.equal(expected);
    });
});

describe('when both the root part and the native props set styles', () => {
    beforeEach(() => context.render({
        style: { color: 'blue' },
        pt: { root: { style: { color: 'red', marginTop: '3px' } } },
    }));

    it('should merge them with the native styles winning', () => {
        context.textArea.style.color.should.equal('blue');
        context.textArea.style.marginTop.should.equal('3px');
    });
});
