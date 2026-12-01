// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { expect } from 'chai';
import { act } from 'react';
import { DialogContext, DialogContextContent, DialogResult } from '@cratis/arc.react/dialogs';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { Dialog } from '../Dialog';
import { type DialogInTheDom, click, render, unmount } from './given/a_dialog_in_the_dom';

const closeDialog = vi.fn();
let resolveDecision: (close: boolean) => void = () => undefined;
const decision = () => new Promise<boolean>((resolve) => { resolveDecision = resolve; });

const hosted = (onConfirm: () => Promise<boolean>, onCancel: () => Promise<boolean>) => (
    <DialogContext.Provider value={new DialogContextContent({}, closeDialog)}>
        <Dialog title='Race' onConfirm={onConfirm} onCancel={onCancel}>Body</Dialog>
    </DialogContext.Provider>
);

describe('when confirmation and dismissal race', () => {
    let dialog: DialogInTheDom;
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    beforeEach(() => {
        closeDialog.mockReset();
        onConfirm.mockReset().mockImplementation(decision);
        onCancel.mockReset().mockImplementation(decision);
    });
    afterEach(async () => unmount(dialog));

    describe('and cancellation is still being decided', () => {
        beforeEach(async () => {
            dialog = await render(hosted(onConfirm, onCancel));
            await click('Cancel');
            await click('Ok');
            await act(async () => resolveDecision(true));
        });

        it('should not start the confirmation', () => { expect(onConfirm.mock.calls).to.have.lengthOf(0); });
        it('should close once, as cancelled', () => { expect(closeDialog.mock.calls.map(call => call[0])).to.deep.equal([DialogResult.Cancelled]); });
    });

    describe('and confirmation is still being decided', () => {
        beforeEach(async () => {
            dialog = await render(hosted(onConfirm, onCancel));
            await click('Ok');
            await click('Cancel');
            await act(async () => resolveDecision(true));
        });

        it('should not report cancellation', () => { expect(onCancel.mock.calls).to.have.lengthOf(0); });
        it('should close once, as confirmed', () => { expect(closeDialog.mock.calls.map(call => call[0])).to.deep.equal([DialogResult.Ok]); });
    });
});
