// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { descriptorNames, descriptorsIn, sourceRoot } from './describedComponents';

const MINIMUM_DESCRIBED_COMPONENTS = 61;

describe('when checking presentation descriptor coverage', () => {
    it('should recognize typed declarations rather than identity markers alone', () => {
        descriptorNames("describeComponent<ExampleProps>('Example', []); data-cratis-component='MarkerOnly'")
            .should.deep.equal(['Example']);
    });

    it('should retain at least thirty statically described component types', () => {
        const described = new Set(descriptorsIn(sourceRoot));
        described.size.should.be.at.least(MINIMUM_DESCRIBED_COMPONENTS);
    });
});
