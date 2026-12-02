// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The Source directory, with a trailing separator. */
export const sourceRoot = fileURLToPath(new URL('../', import.meta.url));

/** The component names declared by `describeComponent<Props>('Name'` literals in a source text. */
export const descriptorNames = (source: string): string[] =>
    [...source.matchAll(/describeComponent<\w+>\(\s*'(\w+)'/gu)].map((match) => match[1]);

/** The component names described anywhere under a directory (production sources only). */
export const descriptorsIn = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
        return ['node_modules', 'dist'].includes(entry.name) || entry.name.startsWith('for_') || entry.name.startsWith('.')
            ? []
            : descriptorsIn(`${directory}${entry.name}/`);
    }
    return /\.tsx?$/u.test(entry.name) && !entry.name.includes('.stories.')
        ? descriptorNames(readFileSync(`${directory}${entry.name}`, 'utf8'))
        : [];
});
