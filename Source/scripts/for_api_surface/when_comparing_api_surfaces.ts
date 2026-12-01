// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { describe, expect, it } from 'vitest';
import { compareApiSurfaces, serializeApiSurface } from '../lib/api-surface.mjs';

describe('when comparing API surfaces', () => {
    it('should find no difference between identical surfaces', () => {
        const surface = { './A': { a: 'a', b: 'b' }, './B': {} };
        expect(compareApiSurfaces(surface, structuredClone(surface))).toEqual({ removed: [], changed: [], added: [] });
    });

    it('should name every kind of difference with its qualified name', () => {
        expect(compareApiSurfaces(
            { './A': { kept: 'kept', removed: 'removed', changed: 'before' }, './Gone': { x: 'x' } },
            { './A': { kept: 'kept', changed: 'after', added: 'added' }, './New': { y: 'y' } },
        )).toEqual({
            removed: ['./A#removed', './Gone (subpath removed)'],
            changed: ['./A#changed'],
            added: ['./A#added', './New (new subpath)'],
        });
    });

    it('should order subpaths ordinally and names by their order within each surface', () => {
        const result = compareApiSurfaces(
            { './b': { z: '1', y: '1', x: '1' }, './Z': { gone: '1' }, './a': { n: '1', m: '1' } },
            { './b': { x: '1', w: '1', v: '1' }, './_': { new: '1' }, './a': { n: '2', m: '2', l: '1', k: '1' } },
        );
        expect(result).toEqual({
            removed: ['./Z (subpath removed)', './b#z', './b#y'],
            changed: ['./a#n', './a#m'],
            added: ['./_ (new subpath)', './a#l', './a#k', './b#w', './b#v'],
        });
    });

    it('should compare a subpath without exports name by name', () => {
        expect(compareApiSurfaces({ './A': {} }, { './A': { a: 'a' } })).toEqual({ removed: [], changed: [], added: ['./A#a'] });
        expect(compareApiSurfaces({ './A': { a: 'a' } }, { './A': {} })).toEqual({ removed: ['./A#a'], changed: [], added: [] });
    });

    it('should treat names that exist on Object.prototype as ordinary export names', () => {
        expect(compareApiSurfaces({ './A': { a: 'a' } }, { './A': { a: 'a', toString: 'x', constructor: 'y' } }))
            .toEqual({ removed: [], changed: [], added: ['./A#toString', './A#constructor'] });
        expect(compareApiSurfaces({ './A': { toString: 'x', constructor: 'y' } }, { './A': {} }))
            .toEqual({ removed: ['./A#toString', './A#constructor'], changed: [], added: [] });
        expect(compareApiSurfaces({ './A': { toString: 'x' } }, { './A': { toString: 'z' } }))
            .toEqual({ removed: [], changed: ['./A#toString'], added: [] });
    });

    it('should report a whole subpath once rather than each of its exports', () => {
        expect(compareApiSurfaces({}, { './A': { a: 'a', b: 'b' } })).toEqual({ removed: [], changed: [], added: ['./A (new subpath)'] });
        expect(compareApiSurfaces({ './A': { a: 'a', b: 'b' } }, {})).toEqual({ removed: ['./A (subpath removed)'], changed: [], added: [] });
    });

    it('should serialize a surface as indented JSON with a trailing newline', () => {
        expect(serializeApiSurface({ './A': { a: 'x' } })).toBe('{\n  "./A": {\n    "a": "x"\n  }\n}\n');
    });
});
