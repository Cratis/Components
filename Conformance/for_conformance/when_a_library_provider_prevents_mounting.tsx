// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { expect } from 'chai';
import { useEffect, type ComponentType, type ReactNode } from 'react';
import sourcePackage from '../../Source/package.json';
import { unstable_defineUiLibrary } from '@cratis/components/renderer';
import { unstable_cratisBuiltIn } from '@cratis/components/renderer/builtin';
import { describe, it } from 'vitest';
import { runConformance } from '../src/index.js';

const BrokenProvider = () => {
    throw new Error('Provider refuses to mount.');
};

const ThrowingOnUnmount = ({ children }: { readonly children?: ReactNode }) => {
    useEffect(
        () => () => {
            throw new Error('Provider refuses to clean up.');
        },
        [],
    );
    return children;
};

const libraryWith = (Provider?: ComponentType<{ readonly children?: ReactNode }>) =>
    unstable_defineUiLibrary({
        ...unstable_cratisBuiltIn,
        id: 'provider-smoke',
        displayName: 'Provider smoke',
        ...(Provider ? { Provider } : {}),
    });

const providerCheck = async (library: ReturnType<typeof libraryWith>) => {
    const report = await runConformance(library, { metadata: sourcePackage.cratis, document });
    return report.checks.find((check) => check.id === 'contract.libraryProvider');
};

describe('when a library Provider prevents mounting', () => {
    it('should fail the conformance run', async () => {
        const check = await providerCheck(libraryWith(BrokenProvider));

        expect(check?.status).to.equal('failed');
    }, 30_000);

    it('should fail the check, not the run, when its cleanup throws, and detach its host', async () => {
        const before = document.body.children.length;

        const check = await providerCheck(libraryWith(ThrowingOnUnmount));

        expect(check?.status).to.equal('failed');
        expect(document.body.children.length).to.equal(before);
    }, 30_000);

    it('should pass for a library whose Provider mounts', async () => {
        const check = await providerCheck(libraryWith());

        expect(check?.status).to.equal('passed');
    }, 30_000);
});
