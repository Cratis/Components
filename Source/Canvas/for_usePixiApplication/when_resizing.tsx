// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import * as PIXI from 'pixi.js';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { a_pixi_application, FakeResizeObserver } from './given/a_pixi_application';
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

describe('when mounted in a container', () => {
    beforeEach(() => context.render());

    it('should observe only the container', () => {
        FakeResizeObserver.instances.length.should.equal(1);
        (context.observer.observed.length === 1 && context.observer.observed[0] === context.container).should.equal(true);
    });
});

describe('when the container resizes before the application is initialized', () => {
    beforeEach(async () => {
        context.holdInitialization();
        await context.render();
        context.observer.notify();
    });

    it('should not resize or render', () => {
        context.app.renderer.resize.mock.calls.length.should.equal(0);
        context.app.renderer.render.mock.calls.length.should.equal(0);
    });
});

describe('when the container resizes after the application is initialized', () => {
    beforeEach(async () => {
        await context.render();
        context.world.addChild(new PIXI.Container());
        context.app.renderer.render.mockClear();
        context.size({ rect: { width: 1, height: 1 }, client: { width: 640, height: 480 } });
        context.observer.notify();
    });

    it('should resize the renderer to the container client size and then render', () => {
        context.app.renderer.resize.mock.calls.should.deep.equal([[640, 480]]);
        context.app.renderer.render.mock.calls.should.deep.equal([[context.app.stage]]);
        context.app.renderer.resize.mock.invocationCallOrder[0].should.be.lessThan(fakeSystemTicker.update.mock.invocationCallOrder[0]);
    });
});

describe('when the container resizes with an empty world', () => {
    beforeEach(async () => {
        await context.render();
        context.app.renderer.render.mockClear();
        context.observer.notify();
    });

    it('should resize the renderer without rendering', () => {
        context.app.renderer.resize.mock.calls.should.deep.equal([[300, 200]]);
        context.app.renderer.render.mock.calls.length.should.equal(0);
    });
});
