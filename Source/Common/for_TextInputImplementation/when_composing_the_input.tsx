// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import type { InputHTMLAttributes } from 'react';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { a_text_input_implementation } from './given/a_text_input_implementation';

let context: a_text_input_implementation;

beforeEach(() => {
    context = new a_text_input_implementation();
});
afterEach(() => context.unmount());

const partRoot = (root: Record<string, unknown>) => root as InputHTMLAttributes<HTMLInputElement>;

describe('when rendering without any props', () => {
    beforeEach(() => context.render());

    it('should forward the ref to the input', () => {
        (context.ref.current === context.input).should.equal(true);
    });

    it('should be a text input', () => {
        context.input.type.should.equal('text');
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

describe('when rendering with a type', () => {
    beforeEach(() => context.render({ type: 'email' }));

    it('should use that type', () => {
        context.input.type.should.equal('email');
    });
});

describe('when the root part sets a type, a part marker and other attributes', () => {
    beforeEach(() => context.render({
        pt: { root: partRoot({ type: 'number', 'data-cratis-part': 'other', 'data-testid': 'from-part', placeholder: 'Part' }) },
    }));

    it('should keep its own type', () => {
        context.input.type.should.equal('text');
    });

    it('should keep its own part marker', () => {
        context.attribute('data-cratis-part')!.should.equal('root');
    });

    it('should apply the other part attributes', () => {
        context.attribute('data-testid')!.should.equal('from-part');
        context.attribute('placeholder')!.should.equal('Part');
    });
});

describe('when both the root part and the native props set an attribute', () => {
    beforeEach(() => context.render({ placeholder: 'Own', pt: { root: { placeholder: 'Part' } } }));

    it('should use the native prop', () => {
        context.attribute('placeholder')!.should.equal('Own');
    });
});

describe.each([
    { name: 'no extra class names', part: undefined, own: undefined, expected: ['cratis-text-input'] },
    { name: 'a part class name', part: 'part-class', own: undefined, expected: ['cratis-text-input', 'part-class'] },
    { name: 'its own class name', part: undefined, own: 'own-class', expected: ['cratis-text-input', 'own-class'] },
    { name: 'part and own class names', part: 'part-class', own: 'own-class', expected: ['cratis-text-input', 'part-class', 'own-class'] },
    { name: 'empty class names', part: '', own: '', expected: ['cratis-text-input'] },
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
        context.input.style.color.should.equal('blue');
        context.input.style.marginTop.should.equal('3px');
    });
});
