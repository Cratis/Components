// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { a_pixi_application } from './given/a_pixi_application';

vi.mock('pixi.js', async (importOriginal) => {
    const { FakeApplication: Application, fakeSystemTicker: system } = await import('./given/fake_pixi');
    return { ...(await importOriginal<typeof import('pixi.js')>()), Application, Ticker: { system } };
});

let context: a_pixi_application;

beforeEach(() => {
    context = new a_pixi_application();
});
afterEach(() => context.unmount());

describe('when initializing with a capture layer', () => {
    beforeEach(() => context.render('data-capture-layer'));

    it('should mark the canvas with the capture layer', () => {
        context.canvas.getAttribute('data-capture-layer')!.should.equal('true');
    });
});

describe('when a capture layer is set before the application finishes initializing', () => {
    beforeEach(async () => {
        context.holdInitialization();
        await context.render('data-capture-layer');
    });

    it('should not mark the canvas yet', () => {
        (context.canvas.getAttribute('data-capture-layer') === null).should.equal(true);
    });

    describe('and the application finishes initializing', () => {
        beforeEach(() => context.completeInitialization());

        it('should mark the canvas with the capture layer', () => {
            context.canvas.getAttribute('data-capture-layer')!.should.equal('true');
        });
    });
});

describe.each([undefined, ''])('when initializing with the capture layer %j', (captureLayer) => {
    beforeEach(() => context.render(captureLayer));

    it('should not mark the canvas', () => {
        context.canvas.getAttributeNames().should.deep.equal(['style']);
    });
});

describe('when the capture layer changes', () => {
    beforeEach(async () => {
        await context.render('data-capture-layer');
        await context.render('data-other-layer');
    });

    it('should move the mark to the new capture layer', () => {
        (context.canvas.getAttribute('data-capture-layer') === null).should.equal(true);
        context.canvas.getAttribute('data-other-layer')!.should.equal('true');
    });
});

describe('when the capture layer is removed', () => {
    beforeEach(async () => {
        await context.render('data-capture-layer');
        await context.render(undefined);
    });

    it('should remove the mark', () => {
        (context.canvas.getAttribute('data-capture-layer') === null).should.equal(true);
    });
});

describe('when unmounting with a capture layer', () => {
    beforeEach(async () => {
        await context.render('data-capture-layer');
        await context.unmount();
    });

    it('should remove the mark', () => {
        (context.canvas.getAttribute('data-capture-layer') === null).should.equal(true);
    });
});
