// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { createPortal } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { useOutsidePress } from '../useOutsidePress';

const Host = ({ onOutside }: { onOutside: () => void }) => {
    const panelRef = { current: null as HTMLDivElement | null };
    const inside = useOutsidePress(true, [panelRef], onOutside);
    return (
        <>
            <div ref={element => { panelRef.current = element; }} data-testid='panel' {...inside}>
                <button data-testid='inside' onPointerDown={event => event.stopPropagation()} />
                {createPortal(<button data-testid='portaled' onPointerDown={event => event.stopPropagation()} />, document.body)}
            </div>
            <button data-testid='outside' onPointerDown={event => event.stopPropagation()} />
        </>
    );
};

describe('when the press stops propagation', () => {
    let container: HTMLDivElement;
    let root: Root;
    let outsidePresses: number;

    const pressOn = (testId: string) => act(async () => {
        document.body.querySelector(`[data-testid="${testId}"]`)!
            .dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
        await new Promise(resolve => setTimeout(resolve, 5));
    });

    beforeEach(async () => {
        (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
        outsidePresses = 0;
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => root.render(<Host onOutside={() => { outsidePresses++; }} />));
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
    });

    it('should report a press on an outside element once', async () => {
        await pressOn('outside');
        outsidePresses.should.equal(1);
    });

    for (const testId of ['inside', 'portaled']) {
        it(`should not report a press on the ${testId} element`, async () => {
            await pressOn(testId);
            outsidePresses.should.equal(0);
        });
    }

    it('should not report a press after it is unmounted', async () => {
        await act(async () => {
            document.body.querySelector('[data-testid="outside"]')!
                .dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
            root.unmount();
            await new Promise(resolve => setTimeout(resolve, 5));
        });
        outsidePresses.should.equal(0);
    });
});
