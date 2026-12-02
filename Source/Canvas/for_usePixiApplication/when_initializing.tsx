// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { a_pixi_application } from './given/a_pixi_application';
import { FakeApplication, fakeSystemTicker } from './given/fake_pixi';

vi.mock('pixi.js', async (importOriginal) => {
    const { FakeApplication: Application, fakeSystemTicker: system } = await import('./given/fake_pixi');
    return { ...(await importOriginal<typeof import('pixi.js')>()), Application, Ticker: { system } };
});

let context: a_pixi_application;

beforeEach(() => {
    context = new a_pixi_application();
});
afterEach(() => context.unmount());

describe('when initializing in a container', () => {
    beforeEach(() => context.render());

    it('should create exactly one application', () => {
        FakeApplication.instances.length.should.equal(1);
    });

    it('should initialize a transparent, manually rendered application at the container size', () => {
        context.app.init.mock.calls.should.deep.equal([[{
            backgroundAlpha: 0,
            antialias: true,
            autoDensity: true,
            resolution: 1,
            width: 320,
            height: 240,
            autoStart: false,
        }]]);
    });

    it('should expose the application and add a world at the starting camera to its stage', () => {
        (context.result.appRef.current === (context.app as unknown)).should.equal(true);
        (context.result.worldRef.current === context.world).should.equal(true);
        context.app.stage.children.length.should.equal(1);
        context.world.position.x.should.equal(12);
        context.world.position.y.should.equal(34);
        context.world.scale.x.should.equal(1.5);
        context.world.scale.y.should.equal(1.5);
    });

    it('should append a block canvas without touch actions to the container', () => {
        (context.canvas.parentElement === context.container).should.equal(true);
        context.canvas.style.display.should.equal('block');
        context.canvas.style.touchAction.should.equal('none');
    });

    it('should be ready', () => {
        context.result.pixiReady.should.equal(true);
    });

    it('should render the stage, then stop the system ticker, then report the application and world', () => {
        context.app.renderer.render.mock.calls.should.deep.equal([[context.app.stage]]);
        context.onReady.mock.calls.length.should.equal(1);
        (context.onReady.mock.calls[0][0].app === (context.app as unknown)).should.equal(true);
        (context.onReady.mock.calls[0][0].world === context.world).should.equal(true);
        Object.keys(context.onReady.mock.calls[0][0]).should.deep.equal(['app', 'world']);
        context.app.renderer.render.mock.invocationCallOrder[0].should.be.lessThan(fakeSystemTicker.stop.mock.invocationCallOrder[0]);
        fakeSystemTicker.stop.mock.invocationCallOrder[0].should.be.lessThan(context.onReady.mock.invocationCallOrder[0]);
    });

    it('should start with no sprites', () => {
        context.result.spritesRef.current.size.should.equal(0);
    });

    it('should return only the application, world, sprites, readiness and render function', () => {
        Object.keys(context.result).should.deep.equal(['appRef', 'worldRef', 'spritesRef', 'pixiReady', 'render']);
    });
});

describe.each([
    { name: 'a measured size', rect: { width: 320, height: 240 }, client: { width: 300, height: 200 }, expected: [320, 240] },
    { name: 'no measured size', rect: { width: 0, height: 0 }, client: { width: 300, height: 200 }, expected: [300, 200] },
    { name: 'only a measured width', rect: { width: 320, height: 0 }, client: { width: 300, height: 200 }, expected: [320, 200] },
    { name: 'only a measured height', rect: { width: 0, height: 240 }, client: { width: 300, height: 200 }, expected: [300, 240] },
    { name: 'no size at all', rect: { width: 0, height: 0 }, client: { width: 0, height: 0 }, expected: [800, 600] },
    { name: 'a negative measured size', rect: { width: -5, height: -5 }, client: { width: 0, height: 0 }, expected: [800, 600] },
])('when initializing in a container with $name', ({ rect, client, expected }) => {
    beforeEach(() => {
        context.size({ rect, client });
        return context.render();
    });

    it('should initialize the application at the resolved size', () => {
        const options = context.app.init.mock.calls[0][0];
        [options.width, options.height].should.deep.equal(expected);
    });
});

describe.each([
    { ratio: 2, expected: 2 },
    { ratio: 0, expected: 1 },
])('when initializing on a display with a device pixel ratio of $ratio', ({ ratio, expected }) => {
    beforeEach(() => {
        vi.stubGlobal('devicePixelRatio', ratio);
        return context.render();
    });

    it('should use the resolved resolution', () => {
        context.app.init.mock.calls[0][0].resolution!.should.equal(expected);
    });
});

describe('when initializing without a container', () => {
    beforeEach(() => {
        context.containerRef.current = null;
        return context.render();
    });

    it('should not create an application', () => {
        FakeApplication.instances.length.should.equal(0);
    });

    it('should not be ready', () => {
        context.result.pixiReady.should.equal(false);
        (context.result.appRef.current === null).should.equal(true);
    });

    it('should not observe any resizing', () => {
        (context.observer === undefined).should.equal(true);
    });
});

describe('when rerendering after initializing', () => {
    beforeEach(async () => {
        await context.render();
        await context.render();
    });

    it('should keep the one application', () => {
        FakeApplication.instances.length.should.equal(1);
        context.app.init.mock.calls.length.should.equal(1);
    });
});
