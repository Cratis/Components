// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

// @vitest-environment jsdom

import { act } from 'react';
import { measured, renderSection, unmount, type SectionInTheDom } from './given/a_section_in_the_dom';

describe('when switching contexts', () => {
    let rendered: SectionInTheDom;

    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        rendered = await renderSection({ activeContext: 'draw' });
        measured.width = 200;
        measured.height = 32;
        await rendered.rerender({ activeContext: 'text' });
    });

    afterEach(async () => {
        await unmount(rendered);
        vi.useRealTimers();
    });

    it('should activate the new context', () => rendered.context('text').getAttribute('data-active')!.should.equal('true'));
    it('should deactivate the previous context', () => rendered.context('draw').hasAttribute('data-active').should.be.false);
    it('should be transitioning', () => rendered.section().getAttribute('data-transitioning')!.should.equal('true'));
    it('should size itself to the new context', () => {
        rendered.section().style.width.should.equal('200px');
        rendered.section().style.height.should.equal('32px');
    });

    describe('and the transition has not finished', () => {
        beforeEach(async () => {
            await act(async () => {
                vi.advanceTimersByTime(349);
            });
        });

        it('should still be transitioning', () => rendered.section().getAttribute('data-transitioning')!.should.equal('true'));
    });

    describe('and the transition has finished', () => {
        beforeEach(async () => {
            await act(async () => {
                vi.advanceTimersByTime(350);
            });
        });

        it('should no longer be transitioning', () => rendered.section().hasAttribute('data-transitioning').should.be.false);
    });

    describe('and back again before the transition finished', () => {
        beforeEach(async () => {
            await act(async () => {
                vi.advanceTimersByTime(200);
            });
            await rendered.rerender({ activeContext: 'draw' });
            await act(async () => {
                vi.advanceTimersByTime(200);
            });
        });

        it('should restart the transition', () => rendered.section().getAttribute('data-transitioning')!.should.equal('true'));
        it('should activate the previous context again', () => rendered.context('draw').getAttribute('data-active')!.should.equal('true'));
    });

    describe('and rendered again with the same context', () => {
        beforeEach(async () => {
            await act(async () => {
                vi.advanceTimersByTime(350);
            });
            await rendered.rerender({ activeContext: 'text' });
        });

        it('should not start a transition', () => rendered.section().hasAttribute('data-transitioning').should.be.false);
    });
});
