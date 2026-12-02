// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { describe, it } from 'vitest';
import { formatNumber, getMonthNames } from '../index';

describe('when formatting numbers and month names', () => {
    it('should format a number with the requested grouping and precision', () => {
        expect(formatNumber(1234.5, 'nb-NO', { minimumFractionDigits: 2 })).to.equal('1\u00a0234,50');
    });

    it.each([undefined, null, Number.NaN, Number.POSITIVE_INFINITY])('should return an empty string for %s', value => {
        expect(formatNumber(value, 'en-US')).to.equal('');
    });

    it('should produce the twelve localized Gregorian month names in calendar order', () => {
        const months = getMonthNames('nb-NO-u-ca-islamic', 'long');
        expect(months).to.have.length(12);
        expect(months[0]).to.equal('januar');
        expect(months[11]).to.equal('desember');
    });
});
