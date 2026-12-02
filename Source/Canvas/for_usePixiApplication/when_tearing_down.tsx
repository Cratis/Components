// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import * as PIXI from 'pixi.js';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { a_pixi_application } from './given/a_pixi_application';
import { fakeSystemTicker } from './given/fake_pixi';

vi.mock('pixi.js', async (importOriginal) => {
    const { FakeApplication: Application, fakeSystemTicker: system } = await import('./given/fake_pixi');
    return { ...(await importOriginal<typeof import('pixi.js')>()), Application, Ticker: { system } };
});

let context: a_pixi_application;

beforeEach(() => {
    context = new a_pixi_application();
});
afterEach(() => context.unmount());

describe('when unmounting after initializing', () => {
    let result: a_pixi_application['result'];

    beforeEach(async () => {
        await context.render();
        result = context.result;
        result.spritesRef.current.set('item', new PIXI.Container());
        await context.unmount();
    });

    it('should destroy the application with its children', () => {
        context.app.destroy.mock.calls.should.deep.equal([[true, { children: true }]]);
    });

    it('should clear the application, world and sprites', () => {
        (result.appRef.current === null).should.equal(true);
        (result.worldRef.current === null).should.equal(true);
        result.spritesRef.current.size.should.equal(0);
    });

    it('should stop observing resizing', () => {
        context.observer.disconnect.mock.calls.length.should.equal(1);
    });
});

describe('when unmounting before the application finishes initializing', () => {
    let result: a_pixi_application['result'];

    beforeEach(async () => {
        context.holdInitialization();
        await context.render();
        result = context.result;
        await context.unmount();
        await context.completeInitialization();
    });

    it('should destroy the application with its children once it finishes', () => {
        context.app.destroy.mock.calls.should.deep.equal([[true, { children: true }]]);
    });

    it('should not keep, attach or report the application', () => {
        (result.appRef.current === null).should.equal(true);
        (result.worldRef.current === null).should.equal(true);
        (context.canvas.parentElement === null).should.equal(true);
        context.app.stage.children.length.should.equal(0);
        context.onReady.mock.calls.length.should.equal(0);
        fakeSystemTicker.stop.mock.calls.length.should.equal(0);
    });
});

describe('when the container goes away before the application finishes initializing', () => {
    beforeEach(async () => {
        context.holdInitialization();
        await context.render();
        context.containerRef.current = null;
        await context.completeInitialization();
    });

    it('should destroy the application with its children once it finishes', () => {
        context.app.destroy.mock.calls.should.deep.equal([[true, { children: true }]]);
    });

    it('should not keep, attach or report the application', () => {
        (context.result.appRef.current === null).should.equal(true);
        (context.canvas.parentElement === null).should.equal(true);
        context.result.pixiReady.should.equal(false);
        context.onReady.mock.calls.length.should.equal(0);
    });
});

describe('when there is no ready callback', () => {
    beforeEach(() => {
        context.onReadyRef.current = undefined;
        return context.render();
    });

    it('should still become ready', () => {
        context.result.pixiReady.should.equal(true);
        fakeSystemTicker.stop.mock.calls.length.should.equal(1);
    });
});
