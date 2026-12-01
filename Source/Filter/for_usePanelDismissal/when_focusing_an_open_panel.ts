// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it } from 'vitest';
import { focusPanelUnlessFocused } from '../usePanelDismissal';

let outside: HTMLButtonElement;
let panel: HTMLDivElement;
let inner: HTMLButtonElement;

beforeEach(() => {
    outside = document.createElement('button');
    panel = document.createElement('div');
    panel.tabIndex = -1;
    inner = document.createElement('button');
    panel.append(inner);
    document.body.append(outside, panel);
    outside.focus();
});

afterEach(() => {
    outside.remove();
    panel.remove();
});

describe('when focusing an open panel while focus is outside it', () => {
    beforeEach(() => focusPanelUnlessFocused(true, panel));

    it('should move focus to the panel', () => (document.activeElement === panel).should.be.true);
});

describe('when focusing an open panel while focus is already inside it', () => {
    beforeEach(() => {
        inner.focus();
        focusPanelUnlessFocused(true, panel);
    });

    it('should leave focus where it is', () => (document.activeElement === inner).should.be.true);
});

describe('when focusing a closed panel', () => {
    beforeEach(() => focusPanelUnlessFocused(false, panel));

    it('should leave focus where it is', () => (document.activeElement === outside).should.be.true);
});

describe('when focusing an open panel that is not mounted', () => {
    beforeEach(() => focusPanelUnlessFocused(true, null));

    it('should leave focus where it is', () => (document.activeElement === outside).should.be.true);
});
