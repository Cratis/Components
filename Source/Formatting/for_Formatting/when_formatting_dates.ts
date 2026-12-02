// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { afterEach, describe, it, vi } from 'vitest';
import { formatCalendarDate, formatInstant } from '../index';

const useViewerTimeZone = (timeZone: string) => {
    const DateTimeFormat = Intl.DateTimeFormat;
    // Vitest workers cannot change the host TZ. Keep real Intl formatting, but supply the viewer default.
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locales, options) {
        return new DateTimeFormat(locales, { timeZone, ...options });
    });
};

describe('when formatting dates', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each(['America/Los_Angeles', 'Pacific/Auckland'])('should retain calendar dates in %s, including a DST date and early years', timeZone => {
        useViewerTimeZone(timeZone);
        const options = { year: 'numeric', month: 'numeric', day: 'numeric' } as const;
        expect(formatCalendarDate({ year: 2026, month: 3, day: 8 }, 'en-US', options)).to.equal('3/8/2026');
        expect(formatCalendarDate({ year: 42, month: 3, day: 8 }, 'en-US', options)).to.equal('3/8/42');
        expect(formatCalendarDate({ year: 1, month: 3, day: 8 }, 'en-US', options)).to.equal('3/8/1');
    });

    it('should move an instant across the date boundary in the viewer zone and honor an explicit zone', () => {
        useViewerTimeZone('America/Los_Angeles');
        const instant = '2026-03-08T01:00:00Z';
        expect(formatInstant(instant, 'en-US')).to.equal('3/7/2026');
        expect(formatInstant(new Date(instant), 'en-US', { timeZone: 'Pacific/Auckland' })).to.equal('3/8/2026');
    });

    it.each([undefined, null, { year: 2026, month: 2, day: 29 }, { year: 2026, month: 13, day: 1 }, { year: 2026, month: 1, day: 1.5 }])(
        'should return an empty string for absent or invalid calendar parts (%j)',
        value => { expect(formatCalendarDate(value, 'en-US')).to.equal(''); },
    );

    it.each([undefined, null, new Date(Number.NaN), '2026-02-29T12:00:00Z', '2026-03-08', '2026-03-08T01:00:00'])(
        'should return an empty string for absent or invalid instants or timestamps without offsets (%s)',
        value => { expect(formatInstant(value, 'en-US')).to.equal(''); },
    );
});
