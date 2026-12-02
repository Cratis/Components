// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { prepareCore } from './lib/prepare-core.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = (script) => {
    const result = spawnSync('yarn', ['workspace', '@cratis/components', script], {
        cwd: root,
        stdio: 'inherit',
    });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
};

const result = prepareCore({
    root,
    run,
    ci: process.env.CI,
    force: process.argv.slice(2).includes('--force'),
});
console.log(`Source prepare ${result}`);
