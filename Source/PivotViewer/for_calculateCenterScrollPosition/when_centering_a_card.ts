// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, it } from 'vitest';
import { calculateCenterScrollPosition } from '../utils/animations';

const container = { clientWidth: 800, clientHeight: 600 } as HTMLElement;
const card = { x: 400, y: 500, width: 100, height: 80 };

describe('when centering a card', () => {
    it('should center horizontally and keep a small card well above the bottom', () =>
        calculateCenterScrollPosition(container, card, 2).should.deep.equal({ scrollLeft: 500, scrollTop: 660 }));

    it('should center within the space left by the detail panel', () =>
        calculateCenterScrollPosition(container, card, 2, { detailPanelWidth: 200 }).should.deep.equal({ scrollLeft: 600, scrollTop: 660 }));

    it('should not scroll before the start of the content', () =>
        calculateCenterScrollPosition(container, { x: 10, y: 10, width: 20, height: 20 }, 1).should.deep.equal({ scrollLeft: 0, scrollTop: 0 }));

    it('should clamp to the content height', () =>
        calculateCenterScrollPosition(container, card, 2, { totalHeight: 600 }).should.deep.equal({ scrollLeft: 500, scrollTop: 600 }));

    it('should center a tall card vertically', () =>
        calculateCenterScrollPosition(container, { x: 0, y: 100, width: 100, height: 1000 }, 1).should.deep.equal({ scrollLeft: 0, scrollTop: 300 }));
});
