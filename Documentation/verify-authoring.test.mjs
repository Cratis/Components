// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, test } from 'node:test';
import { should } from 'chai';

should();

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'verify-authoring.mjs');
const passedPrefix = 'Documentation authoring validation passed';
const failedHeader = 'Documentation authoring validation failed:';
const asideError = (location, variant) =>
    `${location}: Unknown Starlight aside variant '${variant}'. Use note, tip, caution, or danger.`;
const importError = (location) => `${location}: Imports require .mdx; in .md they render as visible prose.`;
const componentError = (location, name) => `${location}: <${name}> requires .mdx; in .md it renders as an inert element.`;
const collisionError = (page, directory) =>
    `${page}: Conflicts with ${directory}/index.md[x]. The site demotes the directory index to /overview/ and can orphan it; keep one landing page for the route.`;

let root;
let documentation;

const write = (file, content = '# Title\n') => {
    const target = path.join(documentation, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
};

/** Runs a copy of the script from a Documentation folder holding only the fixture pages. */
const verify = () => {
    copyFileSync(script, path.join(documentation, 'verify-authoring.mjs'));
    const result = spawnSync(process.execPath, [path.join(documentation, 'verify-authoring.mjs')], { cwd: root, encoding: 'utf8' });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

const errorsOf = (result) => {
    const lines = result.stderr.split('\n').filter((line) => line !== '');
    lines[0].should.equal(failedHeader);
    return lines.slice(1).map((line) => line.replace(/^ {2}- /u, ''));
};

describe('when verifying documentation authoring', () => {
    beforeEach(() => {
        root = mkdtempSync(path.join(os.tmpdir(), 'verify-authoring-spec-'));
        documentation = path.join(root, 'Documentation');
        mkdirSync(documentation);
    });
    afterEach(() => rmSync(root, { recursive: true, force: true }));

    test('should pass and count the pages of each kind below the folder', () => {
        write('index.mdx');
        write('guide.md');
        write('nested/deeper/page.MD');
        write('nested/other.mdx');
        write('notes.txt', ':::warning\n');
        const result = verify();
        result.status.should.equal(0);
        result.stdout.should.equal(`${passedPrefix} for 4 files (2 .md, 2 .mdx).\n`);
        result.stderr.should.equal('');
    });

    test('should pass an empty folder', () => {
        const result = verify();
        result.status.should.equal(0);
        result.stdout.should.equal(`${passedPrefix} for 0 files (0 .md, 0 .mdx).\n`);
    });

    test('should accept the known aside variants', () => {
        write('page.md', ':::note\n:::\n  :::tip[Title]\n:::caution\n:::danger{icon="x"}\n:::\n');
        verify().status.should.equal(0);
    });

    test('should fail on an unknown aside variant with its location', () => {
        write('page.md', '# Title\n\n:::warning\n:::\n  :::my-aside\n');
        write('nested/page.mdx', ':::info\n');
        const result = verify();
        result.status.should.equal(1);
        result.stdout.should.equal('');
        errorsOf(result).sort().should.deep.equal([
            asideError('Documentation/nested/page.mdx:1', 'info'),
            asideError('Documentation/page.md:3', 'warning'),
            asideError('Documentation/page.md:5', 'my-aside'),
        ]);
    });

    test('should fail on imports and components in Markdown but not in MDX', () => {
        write('page.md', "import Tabs from './Tabs';\nimport './style.css';\n<Tabs>\n</Tabs>\n<Starlight.Card />\n<div>\nimportant\n");
        write('page.mdx', "import Tabs from './Tabs';\n<Tabs>\n</Tabs>\n");
        errorsOf(verify()).should.deep.equal([
            importError('Documentation/page.md:1'),
            importError('Documentation/page.md:2'),
            componentError('Documentation/page.md:3', 'Tabs'),
            componentError('Documentation/page.md:4', 'Tabs'),
            componentError('Documentation/page.md:5', 'Starlight.Card'),
        ]);
    });

    test('should report the problems of a page in line order', () => {
        write('PAGE.MD', "  <Tabs>\n  :::warning\n  import x from 'y'\n:::info <Card>\n");
        errorsOf(verify()).should.deep.equal([
            componentError('Documentation/PAGE.MD:1', 'Tabs'),
            asideError('Documentation/PAGE.MD:2', 'warning'),
            importError('Documentation/PAGE.MD:3'),
            asideError('Documentation/PAGE.MD:4', 'info'),
        ]);
    });

    test('should ignore everything inside fenced code until a matching fence closes it', () => {
        write(
            'page.md',
            [
                '````md',
                ':::warning',
                '```',
                '~~~',
                '<Tabs>',
                '`````',
                ':::outside-one',
                '~~~~',
                '```',
                "import x from 'y'",
                '~~~',
                '~~~~~',
                '<Outside>',
                '   ```js',
                ':::inside',
                '   ```',
                ':::outside-two',
                '',
            ].join('\n'),
        );
        errorsOf(verify()).should.deep.equal([
            asideError('Documentation/page.md:7', 'outside-one'),
            componentError('Documentation/page.md:13', 'Outside'),
            asideError('Documentation/page.md:17', 'outside-two'),
        ]);
    });

    test('should not carry an unclosed fence into other pages', () => {
        write('page.md', '```\n:::warning\n');
        write('other.md', ':::info\n');
        errorsOf(verify()).should.deep.equal([asideError('Documentation/other.md:1', 'info')]);
    });

    test('should fail on a page beside a directory with its own landing page, after the content problems', () => {
        write('guide.md');
        write('guide/index.md');
        write('setup.mdx');
        write('setup/INDEX.MDX');
        write('zz.md', ':::info\n');
        const errors = errorsOf(verify());
        errors[0].should.equal(asideError('Documentation/zz.md:1', 'info'));
        errors.slice(1).sort().should.deep.equal([
            collisionError('Documentation/guide.md', 'Documentation/guide'),
            collisionError('Documentation/setup.mdx', 'Documentation/setup'),
        ]);
    });

    test('should accept a page beside a directory without a landing page or beside a file', () => {
        write('guide.md');
        write('guide/other.md');
        write('setup.md');
        writeFileSync(path.join(documentation, 'setup'), 'not a directory');
        write('tour.md');
        write('tour/index.html');
        const result = verify();
        result.status.should.equal(0);
        result.stdout.should.equal(`${passedPrefix} for 4 files (4 .md, 0 .mdx).\n`);
    });
});
