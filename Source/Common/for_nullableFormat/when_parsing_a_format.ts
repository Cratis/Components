// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { describe, it } from 'vitest';
import { parseFormat } from '../nullableFormat';

describe('when parsing a format', () => {
    it('should split a nullable format into its base and the marker', () => {
        expect(parseFormat('date-time?')).to.deep.equal({ baseFormat: 'date-time', nullable: true });
    });

    it('should treat a bare marker as nullable with no base format', () => {
        expect(parseFormat('?')).to.deep.equal({ baseFormat: undefined, nullable: true });
    });

    it('should leave a plain format non-nullable', () => {
        expect(parseFormat('date-time')).to.deep.equal({ baseFormat: 'date-time', nullable: false });
        expect(parseFormat(undefined)).to.deep.equal({ baseFormat: undefined, nullable: false });
    });
});
