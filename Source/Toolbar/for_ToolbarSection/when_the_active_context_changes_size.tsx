// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { measured, renderSection, unmount, type SectionInTheDom } from './given/a_section_in_the_dom';

type Watcher = { kind: 'resize' | 'mutation'; target?: Element; callback: () => void; disconnected: boolean };

describe('when the active context changes size', () => {
    let rendered: SectionInTheDom;
    let watchers: Watcher[];
    const originalResizeObserver = globalThis.ResizeObserver;
    const originalMutationObserver = globalThis.MutationObserver;

    const watcherClass = (kind: Watcher['kind']) =>
        class {
            private readonly watcher: Watcher;
            constructor(callback: () => void) {
                this.watcher = { kind, callback, disconnected: false };
                watchers.push(this.watcher);
            }
            observe(target: Element) {
                this.watcher.target = target;
            }
            disconnect() {
                this.watcher.disconnected = true;
            }
        };

    const live = (kind: Watcher['kind']) => watchers.filter(watcher => watcher.kind === kind && !watcher.disconnected);

    const report = async (kind: Watcher['kind']) => {
        await act(async () => live(kind).forEach(watcher => watcher.callback()));
    };

    beforeEach(() => {
        watchers = [];
        // SAFETY: minimal observers that record what is watched; jsdom has no ResizeObserver.
        globalThis.ResizeObserver = watcherClass('resize') as unknown as typeof ResizeObserver;
        globalThis.MutationObserver = watcherClass('mutation') as unknown as typeof MutationObserver;
    });

    afterEach(async () => {
        await unmount(rendered);
        globalThis.ResizeObserver = originalResizeObserver;
        globalThis.MutationObserver = originalMutationObserver;
    });

    describe('and both observers are available', () => {
        beforeEach(async () => {
            rendered = await renderSection({ activeContext: 'draw' });
        });

        it('should watch the active context for resizes', () =>
            live('resize').map(watcher => watcher.target).should.deep.equal([rendered.context('draw')]));
        it('should watch the active context for content changes', () =>
            live('mutation').map(watcher => watcher.target).should.deep.equal([rendered.context('draw')]));

        describe('and it resizes', () => {
            beforeEach(async () => {
                measured.width = 180;
                await report('resize');
            });

            it('should follow the new width', () => rendered.section().style.width.should.equal('180px'));
        });

        describe('and its content changes', () => {
            beforeEach(async () => {
                measured.height = 64;
                await report('mutation');
            });

            it('should follow the new height', () => rendered.section().style.height.should.equal('64px'));
        });

        describe('and another context becomes active', () => {
            beforeEach(async () => {
                await rendered.rerender({ activeContext: 'text' });
            });

            it('should watch only the new context for resizes', () =>
                live('resize').map(watcher => watcher.target).should.deep.equal([rendered.context('text')]));
            it('should watch only the new context for content changes', () =>
                live('mutation').map(watcher => watcher.target).should.deep.equal([rendered.context('text')]));
        });

        describe('and the section is removed', () => {
            beforeEach(async () => {
                await act(async () => rendered.root.unmount());
            });

            it('should stop watching', () => watchers.every(watcher => watcher.disconnected).should.be.true);
        });
    });

    ['constructor', 'toString', '__proto__'].forEach((name) => {
        describe(`and the active context is ${name} without being registered`, () => {
            beforeEach(async () => {
                rendered = await renderSection({ activeContext: name });
            });

            it('should not size the section', () => rendered.section().style.width.should.equal(''));
            it('should watch nothing', () => watchers.should.be.empty);
        });
    });

    describe('and content changes cannot be observed', () => {
        beforeEach(async () => {
            // SAFETY: removes the observer to stand in for an environment without one.
            globalThis.MutationObserver = undefined as unknown as typeof MutationObserver;
            rendered = await renderSection({ activeContext: 'draw' });
        });

        it('should still watch for resizes', () =>
            live('resize').map(watcher => watcher.target).should.deep.equal([rendered.context('draw')]));
        it('should watch for no content changes', () => live('mutation').should.be.empty);
    });
});
