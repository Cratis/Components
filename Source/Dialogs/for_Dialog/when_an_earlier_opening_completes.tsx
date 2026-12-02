// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { expect } from 'chai';
import { act } from 'react';
import { DialogContext, DialogContextContent } from '@cratis/arc.react/dialogs';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { Dialog } from '../Dialog';
import { type DialogInTheDom, click, render, unmount } from './given/a_dialog_in_the_dom';

const closeDialog = vi.fn();
let resolveConfirm: (close: boolean) => void = () => undefined;
const onConfirm = () => new Promise<boolean>((resolve) => { resolveConfirm = resolve; });

// A bare context carries no opening token from Arc, so the dialog has to tell openings apart itself.
const sameRequest = new DialogContextContent({}, closeDialog);
const opening = (visible: boolean, context = sameRequest) => (
    <DialogContext.Provider value={context}>
        <Dialog title='Reopened' visible={visible} onConfirm={onConfirm}>Body</Dialog>
    </DialogContext.Provider>
);

describe('when an earlier opening completes after the dialog was reopened without an opening token', () => {
    let dialog: DialogInTheDom;

    beforeEach(() => closeDialog.mockReset());
    afterEach(async () => unmount(dialog));

    describe('and it was hidden and shown again', () => {
        beforeEach(async () => {
            dialog = await render(opening(true));
            await click('Ok');
            await act(async () => dialog.root.render(opening(false)));
            await act(async () => dialog.root.render(opening(true)));
            await act(async () => resolveConfirm(true));
        });

        it('should not close the newer opening', () => { expect(closeDialog.mock.calls).to.have.lengthOf(0); });
    });

    describe('and the host rebuilt its dialog context while the result was pending', () => {
        beforeEach(async () => {
            dialog = await render(opening(true));
            await click('Ok');
            await act(async () => dialog.root.render(opening(true, new DialogContextContent({}, closeDialog))));
            await act(async () => resolveConfirm(true));
        });

        it('should still close the opening', () => { expect(closeDialog.mock.calls).to.have.lengthOf(1); });
    });

    describe('and another dialog under the same context is shown meanwhile', () => {
        const withNested = () => (
            <DialogContext.Provider value={sameRequest}>
                <Dialog title='Parent' visible={true} onConfirm={onConfirm}>
                    <Dialog title='Nested' visible={true}>Nested body</Dialog>
                </Dialog>
            </DialogContext.Provider>
        );

        beforeEach(async () => {
            dialog = await render(opening(true));
            await click('Ok');
            await act(async () => dialog.root.render(withNested()));
            await act(async () => resolveConfirm(true));
        });

        it('should still close the opening', () => { expect(closeDialog.mock.calls).to.have.lengthOf(1); });
    });

    describe('and the host remounted the dialog while it stayed shown', () => {
        const keyed = (key: string) => (
            <DialogContext.Provider value={sameRequest}>
                <Dialog key={key} title='Remounted' visible={true} onConfirm={onConfirm}>Body</Dialog>
            </DialogContext.Provider>
        );

        beforeEach(async () => {
            dialog = await render(keyed('first'));
            await click('Ok');
            await act(async () => dialog.root.render(keyed('second')));
            await act(async () => resolveConfirm(true));
        });

        it('should still close the opening', () => { expect(closeDialog.mock.calls).to.have.lengthOf(1); });
    });

    describe('and the dialog was unmounted and mounted again as the reopening', () => {
        let earlierConfirm: (close: boolean) => void;

        beforeEach(async () => {
            dialog = await render(opening(true));
            await click('Ok');
            earlierConfirm = resolveConfirm;
            await unmount(dialog);
            dialog = await render(opening(true));
        });

        it('should not close the reopened dialog when the earlier result arrives', async () => {
            await act(async () => earlierConfirm(true));
            expect(closeDialog.mock.calls).to.have.lengthOf(0);
        });

        it('should let the reopened dialog be cancelled while the earlier result is pending', async () => {
            await click('Cancel');
            expect(closeDialog.mock.calls).to.have.lengthOf(1);
        });
    });

    describe('and nothing renewed the opening', () => {
        beforeEach(async () => {
            dialog = await render(opening(true));
            await click('Ok');
            await act(async () => resolveConfirm(true));
        });

        it('should close the opening', () => { expect(closeDialog.mock.calls).to.have.lengthOf(1); });
    });
});
