// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { componentMarkerCoverage } from './componentMarkerCoverage';
import { componentPresentationCoverage } from './componentPresentationCoverage';
import { descriptorsIn, sourceRoot } from './describedComponents';

// Described identities that are not public components: the table header cell a column renders.
const describedButNotPublic = ['DataTableColumn'];

const described = new Set(descriptorsIn(sourceRoot));
const entries = Object.entries(componentPresentationCoverage);

describe('when checking presentation coverage', () => {
    it('should account for every identity-marked component', () => {
        const unaccounted = Object.entries(componentMarkerCoverage)
            .filter(([name, coverage]) => 'marked' in coverage && !(name in componentPresentationCoverage))
            .map(([name]) => name);
        unaccounted.should.deep.equal(
            [],
            `Describe these marked components with describeComponent, or record why they need no descriptor in componentPresentationCoverage: ${unaccounted.join(', ')}`,
        );
    });

    it('should not list a component that is not marked', () => {
        const stale = Object.keys(componentPresentationCoverage).filter((name) => !(name in componentMarkerCoverage));
        stale.should.deep.equal([]);
    });

    it('should mark exactly the described components as described', () => {
        const claimed = entries.filter(([, coverage]) => 'described' in coverage).map(([name]) => name).sort();
        const actual = [...described].filter((name) => !describedButNotPublic.includes(name)).sort();
        claimed.should.deep.equal(actual);
    });

    it('should delegate only to a described component', () => {
        const broken = entries
            .filter(([, coverage]) => 'delegatesTo' in coverage)
            .filter(([, coverage]) => !described.has((coverage as { delegatesTo: string }).delegatesTo))
            .map(([name]) => name);
        broken.should.deep.equal([]);
    });

    it('should give every not-applicable component a reason', () => {
        const unexplained = entries
            .filter(([, coverage]) => 'notApplicable' in coverage && coverage.notApplicable.trim() === '')
            .map(([name]) => name);
        unexplained.should.deep.equal([]);
    });

    it('should classify every component as described, delegated or not applicable', () => {
        const unclassified = entries
            .filter(([, coverage]) => !('described' in coverage || 'delegatesTo' in coverage || 'notApplicable' in coverage))
            .map(([name]) => name);
        unclassified.should.deep.equal([]);
    });
});
