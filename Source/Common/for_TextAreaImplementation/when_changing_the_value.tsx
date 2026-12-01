// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import type { ChangeEvent } from 'react';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { a_text_area_implementation } from './given/a_text_area_implementation';

let context: a_text_area_implementation;

beforeEach(() => {
    context = new a_text_area_implementation();
});
afterEach(() => context.unmount());

describe('when changing the value', () => {
    const partValues: string[] = [];
    const partOnChange = vi.fn((event: ChangeEvent<HTMLTextAreaElement>) => { partValues.push(event.currentTarget.value); });
    const onChange = vi.fn();

    beforeEach(async () => {
        partValues.length = 0;
        partOnChange.mockClear();
        onChange.mockClear();
        await context.render({ onChange, pt: { root: { onChange: partOnChange } } });
        await context.typeValue('First line\nSecond line');
    });

    it('should notify the root part with the change event', () => {
        partOnChange.mock.calls.length.should.equal(1);
        partValues.should.deep.equal(['First line\nSecond line']);
    });

    it('should notify the change handler with the value from a user', () => {
        onChange.mock.calls.length.should.equal(1);
        onChange.mock.calls[0][0].should.equal('First line\nSecond line');
        onChange.mock.calls[0][1].source.should.equal('user');
        onChange.mock.calls[0][1].nativeEvent.should.be.instanceOf(Event);
    });

    it('should notify the root part before the change handler', () => {
        partOnChange.mock.invocationCallOrder[0].should.be.lessThan(onChange.mock.invocationCallOrder[0]);
    });
});

describe('when changing the value without any change handlers', () => {
    beforeEach(async () => {
        await context.render();
        await context.typeValue('Example');
    });

    it('should keep the typed value', () => {
        context.textArea.value.should.equal('Example');
    });
});
