// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { closeOnPanelEscape } from '../usePanelDismissal';

interface Press {
    key: string;
    defaultPrevented?: boolean;
    isComposing?: boolean;
}

let anchor: HTMLButtonElement;
let onClose: ReturnType<typeof vi.fn<() => void>>;
let preventDefault: ReturnType<typeof vi.fn>;
let stopPropagation: ReturnType<typeof vi.fn>;

const press = ({ key, defaultPrevented = false, isComposing = false }: Press) => {
    const event = {
        key,
        defaultPrevented,
        nativeEvent: { isComposing },
        preventDefault,
        stopPropagation,
    } as unknown as ReactKeyboardEvent<HTMLElement>;
    closeOnPanelEscape(event, onClose, { current: anchor });
};

beforeEach(() => {
    anchor = document.createElement('button');
    document.body.append(anchor);
    onClose = vi.fn<() => void>();
    preventDefault = vi.fn();
    stopPropagation = vi.fn();
});

afterEach(() => anchor.remove());

describe('when pressing an unhandled escape in the panel', () => {
    beforeEach(() => press({ key: 'Escape' }));

    it('should close the panel', () => onClose.mock.calls.length.should.equal(1));
    it('should claim the key press', () => preventDefault.mock.calls.length.should.equal(1));
    it('should stop the key press from reaching outer handlers', () => stopPropagation.mock.calls.length.should.equal(1));
    it('should return focus to the anchor', () => (document.activeElement === anchor).should.be.true);
});

describe('when pressing a key the panel should leave alone', () => {
    const ignored: [string, Press][] = [
        ['another key', { key: 'Enter' }],
        ['an escape already handled', { key: 'Escape', defaultPrevented: true }],
        ['an escape while composing', { key: 'Escape', isComposing: true }],
    ];

    for (const [name, pressed] of ignored) {
        it(`should not close the panel for ${name}`, () => {
            press(pressed);
            onClose.mock.calls.length.should.equal(0);
        });

        it(`should not claim the key press for ${name}`, () => {
            press(pressed);
            (preventDefault.mock.calls.length + stopPropagation.mock.calls.length).should.equal(0);
        });

        it(`should not move focus for ${name}`, () => {
            press(pressed);
            (document.activeElement === document.body).should.be.true;
        });
    }
});

describe('when pressing an unhandled escape in the panel without a mounted anchor', () => {
    it('should still close the panel', () => {
        closeOnPanelEscape(
            { key: 'Escape', defaultPrevented: false, nativeEvent: { isComposing: false }, preventDefault, stopPropagation } as unknown as ReactKeyboardEvent<HTMLElement>,
            onClose,
            { current: null },
        );
        onClose.mock.calls.length.should.equal(1);
    });
});
