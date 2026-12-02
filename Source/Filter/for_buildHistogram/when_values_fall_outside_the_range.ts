// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { buildHistogram } from '../utils';
import type { HistogramBucket } from '../types';

describe('when values fall outside the range', () => {
    const result = buildHistogram([-5, 2, 12, 40], 0, 10, 2);

    it('should leave out values below the range', () => {
        result[0].count.should.equal(1);
    });

    it('should count values above the range into the last bucket', () => {
        result[1].count.should.equal(2);
    });

    it('should report the tallest count it counted', () => {
        result.map((bucket) => bucket.maxCount).should.deep.equal([2, 2]);
    });
});

describe('when no value lands in any bucket', () => {
    const result = buildHistogram([-5, -1], 0, 10, 2);

    it('should still produce the requested buckets', () => {
        result.map((bucket) => bucket.count).should.deep.equal([0, 0]);
    });

    it('should report a tallest count of one so bars stay sizable', () => {
        result.map((bucket) => bucket.maxCount).should.deep.equal([1, 1]);
    });
});

describe('when every bucket counted elsewhere is empty', () => {
    const provided: HistogramBucket[] = [
        { start: 0, end: 5, count: 0 },
        { start: 5, end: 10, count: 0 },
    ];
    const result = buildHistogram([], 0, 10, 2, provided);

    it('should keep the buckets it was given', () => {
        result.map(({ start, end, count }) => ({ start, end, count })).should.deep.equal(provided);
    });

    it('should report a tallest count of one so bars stay sizable', () => {
        result.map((bucket) => bucket.maxCount).should.deep.equal([1, 1]);
    });
});
