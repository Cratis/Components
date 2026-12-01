// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, it } from 'vitest';
import { ReadModelView } from '../ReadModelView';

describe.each(['constructor', 'toString', '__proto__'])('when a version id is %s', (id) => {
    let html: string;

    beforeEach(() => {
        html = renderToStaticMarkup(
            <ReadModelView
                versions={[{ id, timestamp: new Date('2024-01-02T13:45:00Z'), label: 'Sample', content: 'State' }]}
                selectedIndex={0}
                hoveredIndex={null}
                onVersionSelect={() => undefined}
                onHoveringCardChange={() => undefined}
            />,
        );
    });

    it('should start the window unflipped', () => html.should.not.match(/class="version-window[^"]*flipped/));
    it('should leave both flip buttons unpressed', () => (html.match(/aria-pressed="false"/g) ?? []).length.should.equal(2));
});
