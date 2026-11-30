// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { format } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runTransformCli } from '../lib/runTransformCli.js';
import { transformButtonVariantTone } from '../lib/buttonVariantToneTransform.js';
import { transformChangeHandlers } from '../lib/changeHandlerTransform.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const scriptsDir = path.join(testDir, '..', 'scripts');
let dir;

beforeEach(() => {
    dir = mkdtempSync(path.join(realpathSync(tmpdir()), 'cratis-components-migration-codemod-'));
    for (const packageName of ['@cratis/components', '@example/ui']) {
        const [scope, name] = packageName.split('/');
        const packageDirectory = path.join(dir, 'node_modules', scope, name);
        mkdirSync(packageDirectory, { recursive: true });
        writeFileSync(
            path.join(packageDirectory, 'package.json'),
            JSON.stringify({
                name: packageName,
                version: '4.0.0',
                exports: { './package.json': './package.json' },
            }),
        );
    }
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

const commands = [
    {
        name: 'button-variant-tone',
        publicName: 'cratis-components-button-variant-tone',
        source: "import { Button } from '@cratis/components/Common';\nexport const x=<Button text/>;\n",
        expected: "variant='ghost'",
        refusal:
            "import { Button } from '@cratis/components/Common';\nexport const x=<Button text={dynamic}/>;\n",
        description:
            'Migrates deprecated Button text/link/outlined/rounded/severity JSX props to variant/tone/shape. Uncertain cases are annotated and reported for manual review.',
        transform: transformButtonVariantTone,
    },
    {
        name: 'change-handler',
        publicName: 'cratis-components-change-handler',
        source: "import { Dropdown, type DropdownChangeEvent } from '@cratis/components/Dropdown';\nexport const x=<Dropdown onChange={(e: DropdownChangeEvent<string>)=>consume(e.value)}/>;\n",
        expected: '(value)=>consume(value)',
        refusal:
            "import { Dropdown } from '@cratis/components/Dropdown';\nexport const x=<Dropdown onChange={(event)=>{log(event);consume(event.value)}}/>;\n",
        description:
            'Migrates structurally-proven Components event-wrapper callbacks to semantic value callbacks. Ambiguous handlers are annotated and reported for manual review.',
        transform: transformChangeHandlers,
    },
];

// This is the only spawned CLI spec; the packed-package check exercises all published bins.
// Allow process startup extra time under load, not the transform assertions above.
it('wires the change-handler bin to the CLI', () => {
    const result = spawnSync(
        process.execPath,
        [path.join(scriptsDir, 'change-handler.js'), '--help'],
        { encoding: 'utf8' },
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Usage: cratis-components-change-handler');
}, 15_000);

for (const command of commands) {
    const run = (args) => {
        const stdout = [];
        const stderr = [];
        const cwd = process.cwd();
        const log = vi.spyOn(console, 'log').mockImplementation((...values) => stdout.push(format(...values)));
        const error = vi.spyOn(console, 'error').mockImplementation((...values) => stderr.push(format(...values)));
        const warn = vi.spyOn(console, 'warn').mockImplementation((...values) => stderr.push(format(...values)));
        try {
            process.chdir(dir);
            const status = runTransformCli(args, {
                command: command.publicName,
                description: command.description,
                transform: command.transform,
            });
            return { status, stdout: stdout.join('\n'), stderr: stderr.join('\n') };
        } finally {
            process.chdir(cwd);
            log.mockRestore();
            error.mockRestore();
            warn.mockRestore();
        }
    };

    describe(`${command.publicName} CLI`, () => {
        it('prints public help, requires paths, and rejects unknown options', () => {
            const help = run(['--help']);
            expect(help.status).toBe(0);
            expect(help.stdout).toContain(`Usage: ${command.publicName}`);
            expect(run([]).status).toBe(1);
            expect(run(['--unknown']).stderr).toContain('Unknown option');
            expect(run(['--package']).stderr).toContain(
                '--package requires a package name',
            );
        });

        it('supports check/apply/idempotent check', () => {
            const file = path.join(dir, 'Component.tsx');
            writeFileSync(file, command.source);
            const pending = run(['--check', file]);
            expect(pending.status).toBe(1);
            expect(pending.stdout).toContain('would rewrite');
            expect(readFileSync(file, 'utf8')).toBe(command.source);

            const apply = run([file]);
            expect(apply.status).toBe(0);
            expect(readFileSync(file, 'utf8')).toContain(command.expected);
            expect(run(['--check', file]).status).toBe(0);
        });

        it('walks supported extensions recursively and skips node_modules', () => {
            const nested = path.join(dir, 'src', 'nested');
            const skipped = path.join(dir, 'node_modules', 'pkg');
            mkdirSync(nested, { recursive: true });
            mkdirSync(skipped, { recursive: true });
            const transformFiles = ['a.jsx', 'e.tsx'];
            const scanOnlyFiles = ['b.mjs', 'c.cjs', 'd.ts', 'f.mts', 'g.cts'];
            for (const file of transformFiles)
                writeFileSync(path.join(nested, file), command.source);
            for (const file of scanOnlyFiles)
                writeFileSync(path.join(nested, file), 'export const scanned = true;\n');
            writeFileSync(path.join(skipped, 'ignored.tsx'), command.source);

            const result = run([dir]);
            expect(result.status).toBe(0);
            expect(result.stdout).toContain('7 file(s) scanned');
            for (const file of transformFiles)
                expect(readFileSync(path.join(nested, file), 'utf8')).toContain(
                    command.expected,
                );
            for (const file of scanOnlyFiles)
                expect(readFileSync(path.join(nested, file), 'utf8')).toBe(
                    'export const scanned = true;\n',
                );
            expect(readFileSync(path.join(skipped, 'ignored.tsx'), 'utf8')).toBe(
                command.source,
            );
        });

        it('writes one TODO but exits nonzero for refusal in apply and subsequent runs', () => {
            const file = path.join(dir, 'Refusal.tsx');
            writeFileSync(file, command.refusal);
            const first = run([file]);
            expect(first.status).toBe(1);
            expect(first.stderr).toContain('manual review');
            const once = readFileSync(file, 'utf8');
            expect(once.match(/TODO\(cratis-codemod\)/gu)).toHaveLength(1);

            const second = run([file]);
            expect(second.status).toBe(1);
            expect(readFileSync(file, 'utf8')).toBe(once);
        });

        if (command.name === 'change-handler') {
            it('reports CommandForm field handlers without rewriting in check and apply modes', () => {
                const file = path.join(dir, 'Field.tsx');
                const source = "import { InputTextField } from '@cratis/components/CommandForm';\nexport const x=<InputTextField onChange={(event)=>consume(event.target.value)}/>;\n";
                writeFileSync(file, source);

                for (const args of [['--check', file], [file], [file]]) {
                    const result = run(args);
                    expect(result.status).toBe(1);
                    expect(result.stderr).toContain('onFieldChange');
                    expect(readFileSync(file, 'utf8')).toBe(source);
                }
            });
        }

        it('honors --package', () => {
            const file = path.join(dir, 'Custom.tsx');
            writeFileSync(
                file,
                command.source.replaceAll('@cratis/components', '@example/ui'),
            );
            expect(run(['--package', '@example/ui', file]).status).toBe(0);
            expect(readFileSync(file, 'utf8')).toContain(command.expected);
        });
    });
}
