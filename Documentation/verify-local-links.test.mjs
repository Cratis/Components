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

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'verify-local-links.mjs');

let root;
let documentation;

const write = (file, lines = ['# Title']) => {
    const target = path.join(documentation, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, Array.isArray(lines) ? `${lines.join('\n')}\n` : lines);
};

/** Scans the fixture folder, given relative to the fixture root the way verify-markdown.sh passes it. */
const verify = (...args) => {
    const result = spawnSync(process.execPath, [script, ...(args.length > 0 ? args : ['Documentation'])], { cwd: root, encoding: 'utf8' });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

const summary = ({ files, local, siteRoutes = 0, external = 0, localhost = 0, otherSchemes = 0 }) => [
    `Markdown files scanned: ${files}`,
    `Local links checked: ${local}`,
    'Intentional exclusions:',
    `  Documentation-site root routes: ${siteRoutes}`,
    `  External HTTP(S) links: ${external}`,
    `  Localhost HTTP(S) links: ${localhost}`,
    `  Other non-file URI schemes: ${otherSchemes}`,
    ''
].join('\n');

const passed = (counts) => `${summary(counts)}Broken local links: 0\n`;
const failed = (failures) => `\nBroken local links: ${failures.length}\n${failures.map(failure => `  ${failure}\n`).join('')}`;

const shouldPass = (result, counts) => {
    result.stderr.should.equal('');
    result.stdout.should.equal(passed(counts));
    result.status.should.equal(0);
};

const shouldFail = (result, counts, failures) => {
    result.stdout.should.equal(summary(counts));
    result.stderr.should.equal(failed(failures));
    result.status.should.equal(1);
};

describe('when verifying local documentation links', () => {
    beforeEach(() => {
        root = mkdtempSync(path.join(os.tmpdir(), 'verify-local-links-spec-'));
        documentation = path.join(root, 'Documentation');
        mkdirSync(documentation);
    });
    afterEach(() => rmSync(root, { recursive: true, force: true }));

    test('should count each kind of link and pass when every local link resolves', () => {
        write('index.md', [
            '# Index',
            '[Guide](guide.md)',
            '[Guide without extension](./guide)',
            '[Directory landing page](nested)',
            '[MDX page](nested/page.mdx)',
            '![Image](images/logo.png)',
            '<img src="images/logo.png" />',
            '[Site route](/components/button)',
            '[Protocol relative](//cdn.example.com/x.js)',
            '[External](https://example.com/docs)',
            '[Localhost](http://localhost:3000/x)',
            '[Loopback](HTTP://127.0.0.1:8080)',
            '[IPv6 loopback](http://[::1]:8080/)',
            '[Mail](mailto:someone@example.com)'
        ]);
        write('guide.md');
        write('nested/index.mdx');
        write('nested/page.mdx', ['# Page', '[Up](..)']);
        write('images/logo.png', 'png');

        shouldPass(verify(), { files: 4, local: 7, siteRoutes: 1, external: 2, localhost: 3, otherSchemes: 1 });
    });

    test('should accept the scan root as an absolute path', () => {
        write('index.md', ['[Guide](guide.md)']);
        write('guide.md');

        shouldPass(verify(documentation), { files: 2, local: 1 });
    });

    test('should scan the folder holding the script when no folder is given', () => {
        write('index.md', ['[Guide](guide.md)']);
        write('guide.md');
        copyFileSync(script, path.join(documentation, 'verify-local-links.mjs'));

        const result = spawnSync(process.execPath, [path.join(documentation, 'verify-local-links.mjs')], { cwd: root, encoding: 'utf8' });

        result.stdout.should.equal(passed({ files: 2, local: 1 }));
        result.status.should.equal(0);
    });

    test('should skip build output, dependency folders and non-markdown files', () => {
        write('index.md', ['[Upper-case page](page.MD)']);
        write('page.MD');
        for (const ignored of ['.yarn', 'coverage', 'dist', 'node_modules', 'storybook-static']) {
            write(`${ignored}/broken.md`, ['[Broken](missing.md)']);
        }
        write('notes.txt', '[Broken](missing.md)\n');

        shouldPass(verify(), { files: 2, local: 1 });
    });

    test('should ignore links inside fenced and inline code', () => {
        write('index.md', [
            '[Guide](guide.md)',
            '[reference]: guide.md',
            '```md',
            '[Broken](missing-in-backtick-fence.md)',
            '[reference]: missing-in-fence.md',
            '```',
            '~~~~',
            '[Broken](missing-in-tilde-fence.md)',
            '~~~',
            '[Still fenced](missing-before-the-long-fence-closes.md)',
            '~~~~',
            'Inline `[Broken](missing-inline.md)` and ``<a href="missing.md">``.',
            '[Reference][reference]'
        ]);
        write('guide.md');

        shouldPass(verify(), { files: 2, local: 2 });
    });

    test('should parse escaped, nested, enclosed and titled inline destinations', () => {
        write('index.md', [
            '[Escaped](guide\\(advanced\\).md)',
            '[Nested [label]](<with space.md>)',
            '[Double-quoted title](guide.md "A (title)")',
            '[Single-quoted title](guide.md \'title\')',
            '[Parenthesized title](guide.md (title))',
            '[Balanced parentheses](guide(advanced).md)',
            '[Padded]( guide.md )',
            '\\[Escaped bracket](missing-escaped.md)',
            '[Not a title](missing-junk.md junk)',
            '[Title without separation](<missing-unseparated.md>"title")',
            '[Unterminated enclosure](<missing-enclosed.md',
            '[Unbalanced](missing(.md',
            '[Whitespace in parentheses](missing(a "title")',
            '[Line break in enclosure](<missing',
            'file.md>)',
            '[Angle in enclosure](<missing<.md>)',
            '<a href=\'guide.md\'>single quotes</a> <link link="guide.md">'
        ]);
        write('guide.md');
        write('guide(advanced).md');
        write('with space.md');

        shouldPass(verify(), { files: 4, local: 9 });
    });

    test('should report local targets that cannot be resolved, with file and line', () => {
        write('page.md', [
            '# Page',
            '[Missing](missing.md)',
            '',
            '[Wrong case](Other.md)'
        ]);
        write('other.md');
        write('nested/page.md', ['[Missing extension](../missing)']);

        shouldFail(verify(), { files: 3, local: 3 }, [
            'Documentation/nested/page.md:1 cannot resolve "../missing"',
            'Documentation/page.md:2 cannot resolve "missing.md"',
            'Documentation/page.md:4 cannot resolve "Other.md"'
        ]);
    });

    test('should report local targets that escape the scan root', () => {
        writeFileSync(path.join(root, 'outside.md'), '# Outside\n');
        write('page.md', ['[Outside](../outside.md)', '[Root folder](..)']);

        shouldFail(verify(), { files: 1, local: 2 }, [
            'Documentation/page.md:1 escapes the scan root with "../outside.md"',
            'Documentation/page.md:2 escapes the scan root with ".."'
        ]);
    });

    test('should resolve heading, duplicate, explicit and same-page anchors and report missing ones', () => {
        write('other.md', [
            '# Heading One',
            '## Heading One ##',
            '## Use <code>Canvas</code> &amp; Data',
            '## What\'s new? (v2)',
            '## Safe <<span data-label=">">Injected</span>> Heading',
            '## Props <Tag value={a > b}>x</Tag> end',
            '## Quoted <x title="q\\"uote>">B</x>',
            '## Compare a < b',
            '<a id="custom-anchor"></a>',
            '```md',
            '## Fenced Heading',
            '```'
        ]);
        write('page.md', [
            '# Page',
            '[First](other.md#heading-one)',
            '[Duplicate](other.md#heading-one-1)',
            '[Inline HTML](other.md#use-canvas-data)',
            '[Punctuation](other.md#whats-new-v2)',
            '[Nested markup](other.md#safe-heading)',
            '[Braces](other.md#props-x-end)',
            '[Quotes](other.md#quoted-b)',
            '[Unclosed tag](other.md#compare-a-b)',
            '[Explicit id](other.md#custom-anchor)',
            '[Same page](#page)',
            '[Encoded](other.md#heading%2Done)',
            '[Query](other.md?view=1#heading-one)',
            '[Fenced](other.md#fenced-heading)',
            '[Missing](other.md#nope)',
            '[Third duplicate](other.md#heading-one-2)'
        ]);

        shouldFail(verify(), { files: 2, local: 15 }, [
            'Documentation/page.md:14 cannot find anchor "#fenced-heading" in Documentation/other.md',
            'Documentation/page.md:15 cannot find anchor "#nope" in Documentation/other.md',
            'Documentation/page.md:16 cannot find anchor "#heading-one-2" in Documentation/other.md'
        ]);
    });

    test('should report invalid URL encoding in a path or fragment', () => {
        write('page.md', [
            '[Bad path](bad%E0%A4%A.md)',
            '[Bad fragment](other.md#%E0%A4%A)'
        ]);
        write('other.md');

        shouldFail(verify(), { files: 2, local: 2 }, [
            'Documentation/page.md:1 has invalid URL encoding in "bad%E0%A4%A.md"',
            'Documentation/page.md:2 has invalid URL encoding in "other.md#%E0%A4%A"'
        ]);
    });

    test('should report an invalid external URL', () => {
        write('page.md', [
            '[Other](other.md)',
            '<a href="http://[bad">bad</a>'
        ]);
        write('other.md');

        shouldFail(verify(), { files: 2, local: 1 }, [
            'Documentation/page.md:2 has invalid external URL "http://[bad"'
        ]);
    });

    test('should resolve reference links and report unresolved ones before other failures', () => {
        write('page.md', [
            '# Page',
            '[Broken](missing.md)',
            '[Full][guide ref]',
            '[Collapsed][]',
            '[Spaced][Guide   Ref]',
            '[Unresolved][nowhere]',
            '![Image][logo]',
            '',
            '[guide ref]: guide.md',
            ' [collapsed]: <guide file.md>',
            '[logo]: images/logo.png "title"'
        ]);
        write('guide.md');
        write('guide file.md');
        write('images/logo.png', 'png');

        shouldFail(verify(), { files: 3, local: 5 }, [
            'Documentation/page.md:6 unresolved reference link "nowhere"',
            'Documentation/page.md:2 cannot resolve "missing.md"'
        ]);
    });

    test('should refuse a scan without Markdown files', () => {
        shouldFail(verify(), { files: 0, local: 0 }, [
            'No Markdown files were found.',
            'No local links were found; refusing to report a vacuous successful scan.'
        ]);
    });

    test('should refuse a scan without local links', () => {
        write('page.md', ['[External](https://example.com)', '[Route](/route)']);

        shouldFail(verify(), { files: 1, local: 0, siteRoutes: 1, external: 1 }, [
            'No local links were found; refusing to report a vacuous successful scan.'
        ]);
    });

    test('should run its self-tests without scanning when asked to', () => {
        write('page.md', ['[Broken](missing.md)']);

        const result = verify('--self-test');

        result.stderr.should.equal('');
        result.stdout.should.match(/^Self-test passed: adversarial destination parsed in \d+\.\d ms; nested heading markup normalized\.\n$/);
        result.status.should.equal(0);
    });
});
