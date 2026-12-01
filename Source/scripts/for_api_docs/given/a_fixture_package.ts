// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** The compiler options the script's own self-test fixtures use. */
export const fixtureTsconfig = JSON.stringify({
    compilerOptions: {
        module: 'ES2022',
        moduleResolution: 'bundler',
        target: 'ES2022',
        strict: false,
        skipLibCheck: true,
        declaration: true,
        jsx: 'react-jsx',
    },
});

/** An `exports` map entry for a barrel at `<name>/index`, the shape Source/package.json uses. */
export const subpath = (name: string) => ({
    types: `./dist/esm/${name}/index.d.ts`,
    import: `./dist/esm/${name}/index.js`,
});

/** Writes the given files into a fresh temporary folder and returns its path. */
export const createFixture = (files: Record<string, string>) => {
    const directory = mkdtempSync(path.join(os.tmpdir(), 'verify-api-docs-spec-'));
    writeFixtureFiles(directory, files);
    return directory;
};

export const writeFixtureFiles = (directory: string, files: Record<string, string>) => {
    for (const [relative, content] of Object.entries(files)) {
        const absolute = path.join(directory, relative);
        mkdirSync(path.dirname(absolute), { recursive: true });
        writeFileSync(absolute, content);
    }
};
