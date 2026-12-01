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

describe('when rendering before the application is initialized', () => {
    beforeEach(async () => {
        context.holdInitialization();
        await context.render();
        context.result.render();
    });

    it('should not drive the system ticker', () => {
        fakeSystemTicker.update.mock.calls.length.should.equal(0);
    });

    it('should not render', () => {
        context.app.renderer.render.mock.calls.length.should.equal(0);
    });
});

describe('when rendering an empty world', () => {
    beforeEach(async () => {
        await context.render();
        context.app.renderer.render.mockClear();
        context.result.render();
    });

    it('should not drive the system ticker', () => {
        fakeSystemTicker.update.mock.calls.length.should.equal(0);
    });

    it('should not render', () => {
        context.app.renderer.render.mock.calls.length.should.equal(0);
    });
});

describe('when rendering a world with content', () => {
    beforeEach(async () => {
        await context.render();
        context.world.addChild(new PIXI.Container());
        context.app.renderer.render.mockClear();
        context.result.render();
    });

    it('should drive the system ticker and then render the stage', () => {
        fakeSystemTicker.update.mock.calls.length.should.equal(1);
        context.app.renderer.render.mock.calls.should.deep.equal([[context.app.stage]]);
        fakeSystemTicker.update.mock.invocationCallOrder[0].should.be.lessThan(context.app.renderer.render.mock.invocationCallOrder[0]);
    });
});

describe('when rerendering', () => {
    let first: () => void;

    beforeEach(async () => {
        await context.render();
        first = context.result.render;
        await context.render('data-other-layer');
    });

    it('should keep the same render function', () => {
        (context.result.render === first).should.equal(true);
    });
});
