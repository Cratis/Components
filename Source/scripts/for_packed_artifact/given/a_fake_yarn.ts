// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** What the fake `yarn` does when invoked: copy an archive to `--out`, fail, or succeed without output. */
export type FakeYarnBehavior =
    | { kind: 'pack'; archive: string }
    | { kind: 'fail'; stdout: string; stderr: string; status: number }
    | { kind: 'produce-nothing' };

const script = (log: string, behavior: FakeYarnBehavior) => {
    const record = `pwd -P > '${log}'\nfor argument in "$@"; do printf '%s\\n' "$argument" >> '${log}'; done\n`;
    switch (behavior.kind) {
        case 'pack':
            return `${record}cp '${behavior.archive}' "$3"\n`;
        case 'fail':
            return `${record}printf '%s' '${behavior.stdout}'\nprintf '%s' '${behavior.stderr}' >&2\nexit ${behavior.status}\n`;
        case 'produce-nothing':
            return record;
    }
};

/** Writes an executable POSIX `yarn` into `<directory>/bin` and returns that folder and a reader for its invocation. */
export const fakeYarn = (directory: string, behavior: FakeYarnBehavior) => {
    const bin = path.join(directory, 'bin');
    const log = path.join(directory, 'yarn-invocation.log');
    mkdirSync(bin, { recursive: true });
    writeFileSync(path.join(bin, 'yarn'), `#!/bin/sh\n${script(log, behavior)}`);
    chmodSync(path.join(bin, 'yarn'), 0o755);
    return {
        bin,
        invocation: () => {
            const [cwd, ...args] = readFileSync(log, 'utf8').split('\n').slice(0, -1);
            return { cwd, args };
        },
    };
};
