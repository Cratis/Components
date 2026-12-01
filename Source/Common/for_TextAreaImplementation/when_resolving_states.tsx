// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import type { TextAreaProps } from '../TextArea';
import { a_text_area_implementation } from './given/a_text_area_implementation';

let context: a_text_area_implementation;

beforeEach(() => {
    context = new a_text_area_implementation();
});
afterEach(() => context.unmount());

describe.each([
    { own: undefined, part: undefined, expected: false },
    { own: true, part: undefined, expected: true },
    { own: undefined, part: true, expected: true },
    { own: false, part: true, expected: false },
    { own: true, part: false, expected: true },
])('when rendering with disabled $own and part disabled $part', ({ own, part, expected }) => {
    beforeEach(() => context.render({ disabled: own, pt: { root: { disabled: part } } }));

    it('should resolve whether the textarea is disabled', () => {
        context.textArea.disabled.should.equal(expected);
    });

    it('should expose the disabled state only when disabled', () => {
        (context.attribute('data-disabled') === (expected ? 'true' : null)).should.equal(true);
    });
});

describe.each([
    { own: undefined, part: undefined, expected: false },
    { own: true, part: undefined, expected: true },
    { own: undefined, part: true, expected: true },
    { own: false, part: true, expected: false },
    { own: true, part: false, expected: true },
])('when rendering with read only $own and part read only $part', ({ own, part, expected }) => {
    beforeEach(() => context.render({ readOnly: own, pt: { root: { readOnly: part } } }));

    it('should resolve whether the textarea is read only', () => {
        context.textArea.readOnly.should.equal(expected);
    });

    it('should expose the read only state only when read only', () => {
        (context.attribute('data-readonly') === (expected ? 'true' : null)).should.equal(true);
    });
});

type AriaInvalid = TextAreaProps['aria-invalid'];

describe.each([
    { invalid: undefined, own: undefined, part: undefined, aria: null, state: null },
    { invalid: true, own: undefined, part: undefined, aria: 'true', state: 'true' },
    { invalid: true, own: 'false', part: undefined, aria: 'false', state: 'true' },
    { invalid: true, own: undefined, part: 'false', aria: 'false', state: 'true' },
    { invalid: false, own: 'true', part: undefined, aria: 'true', state: 'true' },
    { invalid: false, own: true, part: undefined, aria: 'true', state: 'true' },
    { invalid: false, own: false, part: undefined, aria: 'false', state: null },
    { invalid: false, own: 'grammar', part: undefined, aria: 'grammar', state: null },
    { invalid: false, own: undefined, part: 'true', aria: 'true', state: 'true' },
    { invalid: false, own: undefined, part: true, aria: 'true', state: 'true' },
    { invalid: false, own: 'false', part: 'true', aria: 'false', state: null },
])('when rendering with invalid $invalid, aria-invalid $own and part aria-invalid $part', ({ invalid, own, part, aria, state }) => {
    beforeEach(() => context.render({
        invalid,
        'aria-invalid': own as AriaInvalid,
        pt: { root: { 'aria-invalid': part as AriaInvalid } },
    }));

    it('should resolve the aria-invalid attribute', () => {
        (context.attribute('aria-invalid') === aria).should.equal(true);
    });

    it('should expose the invalid state only when invalid', () => {
        (context.attribute('data-invalid') === state).should.equal(true);
    });
});
