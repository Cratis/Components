// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { afterEach, describe, it } from 'vitest';

const repositoryRoot = path.resolve(import.meta.dirname, '../..');
const storyId = 'common-button--default';
const copiedFiles = [
    'Storybook/scripts/verify-composed-manager.mjs',
    'Storybook/scripts/renderer-switch.mjs',
    'Storybook/scripts/lib/adapter-inventory.mjs',
    'Storybook/scripts/lib/composed-story-links.mjs',
    'Storybook/scripts/lib/renderer-options.mjs',
    'Storybook/scripts/lib/schema-validator.mjs',
    'scripts/lib/evidence-inventory.mjs',
    'Source/schemas/ui-adapter.schema.json',
];
const adapterPackages = ['Source', 'Adapters/Mui', 'Adapters/PrimeReact10'];
const refs = ['cratis-built-in', 'cratis-mui', 'cratis-primereact10'];
const roots: string[] = [];

/** The browser cases need Chromium; CI installs it only after the preflight specs run. */
const withBrowser = it.skipIf(!existsSync(chromium.executablePath()));

/** How the fake composed Storybook misbehaves, if at all. */
type Fault = {
    managerPageError?: string;
    embedSelects?: string;
    unsupportedSelectsFirst?: boolean;
    previewRewritesTo?: string;
    missingIndexFor?: string;
    indexEntryType?: string;
    withoutAdapter?: string;
    undocumentedLink?: string;
    withoutManager?: boolean;
    extraSnapshotOption?: string;
};

const managerScript = [
    'const select = document.querySelector(\'select[aria-label="Renderer"]\');',
    'const params = new URLSearchParams(location.search);',
    'const match = /^\\/story\\/([^_]+)_(.+)$/.exec(params.get("path") ?? "");',
    'const show = (ref, story) => {',
    '    document.getElementById("preview").innerHTML = "<iframe src=\\"/renderers/" + ref + "/iframe.html?id=" + story + "\\"></iframe>";',
    '};',
    'if (match) {',
    '    const ref = params.has("embed") && fault.embedSelects ? fault.embedSelects : match[1];',
    '    select.value = ref;',
    '    show(ref, match[2]);',
    '    select.addEventListener("change", () => {',
    '        const url = new URL(location.href);',
    '        url.searchParams.set("path", "/story/" + select.value + "_" + match[2]);',
    '        history.replaceState(null, "", url);',
    '        show(select.value, match[2]);',
    '    });',
    '    if (fault.managerPageError) throw new Error(fault.managerPageError);',
    '} else if (!fault.unsupportedSelectsFirst) {',
    '    select.selectedIndex = -1;',
    '}',
].join('\n');

const write = (root: string, relative: string, content: string) => {
    const file = path.join(root, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
};

const realMetadata = (packageFolder: string) =>
    JSON.parse(readFileSync(path.join(repositoryRoot, packageFolder, 'package.json'), 'utf8')).cratis;

const managerLink = (ref: string, embed = false) => `/?path=/story/${ref}_${storyId}${embed ? '&embed=1' : ''}`;
const previewLink = (ref: string) => `/renderers/${ref}/iframe.html?id=${storyId}`;

/** A repository holding copies of the script and its helpers, and a fake built composed Storybook. */
const composedStorybook = (fault: Fault = {}) => {
    const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'verify-composed-manager-spec-')));
    roots.push(root);
    for (const file of copiedFiles) {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        copyFileSync(path.join(repositoryRoot, file), path.join(root, file));
    }
    symlinkSync(path.join(repositoryRoot, 'node_modules'), path.join(root, 'node_modules'));
    write(root, 'package.json', JSON.stringify({ workspaces: ['Source', 'Adapters/*'] }));
    const adapters = adapterPackages.filter((folder) => realMetadata(folder).id !== fault.withoutAdapter);
    for (const folder of adapters) {
        write(root, `${folder}/package.json`, JSON.stringify({ name: folder, cratis: realMetadata(folder) }));
        write(root, `${folder}/src/index.ts`, '');
    }
    const metadata = adapters.map(realMetadata);
    const options = metadata.map(({ id, displayName }) => `${id}: ${displayName}`);
    write(root, 'Storybook/scripts/storybook-inventory.json', JSON.stringify({ stories: ['common-other--story', storyId] }));
    write(root, 'Storybook/scripts/renderer-inventory.json', JSON.stringify({
        publicRendererOptions: fault.extraSnapshotOption ? [...options, fault.extraSnapshotOption] : options,
    }));
    const links = [...refs.map((ref) => managerLink(ref)), managerLink('cratis-mui', true), previewLink('cratis-mui')];
    write(root, 'Documentation/storybook.mdx', links.filter((link) => link !== fault.undocumentedLink).join('\n'));

    const output = 'Source/storybook-static';
    if (!fault.withoutManager) {
        write(root, `${output}/index.html`, [
            '<!doctype html><html><body>',
            `<select aria-label="Renderer">${metadata.map(({ id, displayName }) => `<option value="${id}">${displayName}</option>`).join('')}</select>`,
            '<div id="preview"></div>',
            `<script>const fault = ${JSON.stringify(fault)};</script>`,
            '<script src="/manager.js"></script>',
            '</body></html>',
        ].join('\n'));
    }
    write(root, `${output}/manager.js`, managerScript);
    for (const ref of refs.filter((candidate) => candidate !== fault.missingIndexFor)) {
        write(root, `${output}/renderers/${ref}/index.json`, JSON.stringify({ entries: { [storyId]: { type: fault.indexEntryType ?? 'story' } } }));
        write(root, `${output}/renderers/${ref}/iframe.html`, [
            '<!doctype html><html><body><div id="storybook-root"><button>Button</button></div>',
            fault.previewRewritesTo ? `<script>if (window.top === window) history.replaceState(null, "", ${JSON.stringify(fault.previewRewritesTo)});</script>` : '',
            '</body></html>',
        ].join('\n'));
    }
    return root;
};

const run = (root: string) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(root, 'Storybook/scripts/verify-composed-manager.mjs')], {
        encoding: 'utf8',
        timeout: 120_000,
    });
    return { status, stdout: stdout.split('\n').filter(Boolean), error: uncaughtMessageOf(stderr) };
};

/** The message Node prints for an uncaught error: after the source excerpt, before the stack trace. */
const uncaughtMessageOf = (stderr: string) =>
    stderr.split('\n\n')[1]?.split('\n    at ')[0].replace(/^Error: /, '');

const verifiedUnsupported = [
    `Verified unsupported /?path=/story/${storyId} selects no renderer or story preview; do not link to it.`,
    `Verified unsupported /?story=cratis-mui_${storyId} selects no renderer or story preview; do not link to it.`,
];
const verifiedManagerLinks = refs.map((ref) => `Verified ${ref} manager link: ${managerLink(ref)} -> ${ref} / ${storyId}.`);

describe('when verifying the composed manager', () => {
    afterEach(() => {
        for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
    });

    withBrowser('should verify unsupported links, every manager link, the embedded manager, every preview and the renderer switch, in that order', () =>
        run(composedStorybook()).should.deep.equal({
            status: 0,
            stdout: [
                ...verifiedUnsupported,
                ...verifiedManagerLinks,
                `Verified iframe-embedded composed manager: ${managerLink('cratis-mui', true)} -> cratis-mui / ${storyId}.`,
                ...refs.map((ref) => `Verified ${ref} direct preview: ${previewLink(ref)} -> ${ref} / ${storyId}.`),
                `Verified switch source: ${managerLink('cratis-mui')} -> cratis-mui / ${storyId}.`,
                `Verified renderer switch: cratis-mui -> cratis-primereact10, preserved '${storyId}'.`,
            ],
            error: undefined,
        }), 120_000);

    it.each<[string, Fault, string]>([
        ['a renderer index is missing', { missingIndexFor: 'cratis-mui' }, "Missing built Storybook index for 'cratis-mui'."],
        ['the link story is not a story', { indexEntryType: 'docs' }, `Story '${storyId}' is missing from 'cratis-built-in' index; update the inventory and story links if it was renamed.`],
        ['the switch source renderer is missing', { withoutAdapter: 'cratis-mui' }, 'The composed manager link verification requires an adapter source and the PrimeReact 10 target.'],
        ['the switch target renderer is missing', { withoutAdapter: 'cratis-primereact10' }, 'The composed manager link verification requires an adapter source and the PrimeReact 10 target.'],
        ['a link is undocumented', { undocumentedLink: previewLink('cratis-mui') }, `Documentation/storybook.mdx is missing the verified story link '${previewLink('cratis-mui')}'; check for a renamed or missing story.`],
        ['the manager is not built', { withoutManager: true }, 'Build the composed Storybook before verifying its manager.'],
    ])('should fail before opening a browser when %s', (_, fault, error) => {
        run(composedStorybook(fault)).should.deep.equal({ status: 1, stdout: [], error });
    }, 60_000);

    withBrowser('should fail when an unsupported link selects a renderer', () =>
        run(composedStorybook({ unsupportedSelectsFirst: true })).should.deep.equal({
            status: 1,
            stdout: [],
            error: "Unsupported URL selected 'cratis-built-in' (preview: 'undefined'); check whether the URL contract changed.",
        }), 120_000);

    withBrowser('should fail a manager link whose page reports errors', () =>
        run(composedStorybook({ managerPageError: 'manager broke' })).should.deep.equal({
            status: 1,
            stdout: verifiedUnsupported,
            error: `cratis-built-in manager link (${managerLink('cratis-built-in')}) did not resolve 'cratis-built-in' story '${storyId}': Page errors: manager broke`,
        }), 120_000);

    withBrowser('should fail a manager link whose renderer options differ from the committed inventory', () =>
        run(composedStorybook({ extraSnapshotOption: 'cratis-extra: Extra renderer' })).should.deep.equal({
            status: 1,
            stdout: verifiedUnsupported,
            error: [
                `cratis-built-in manager link (${managerLink('cratis-built-in')}) did not resolve 'cratis-built-in' story '${storyId}': Renderer options differ from the committed inventory:`,
                '- missing publicRendererOptions: cratis-extra: Extra renderer',
                'Run yarn generate-inventories and review the snapshot diff.',
            ].join('\n'),
        }), 120_000);

    withBrowser('should fail when the embedded manager selects another renderer', () =>
        run(composedStorybook({ embedSelects: 'cratis-primereact10' })).should.deep.equal({
            status: 1,
            stdout: [...verifiedUnsupported, ...verifiedManagerLinks],
            error: "locator.evaluate: Error: Embedded manager selected 'cratis-primereact10' rather than 'cratis-mui'.",
        }), 120_000);

    withBrowser.each([
        ['its story', '?id=renamed'],
        ['its renderer', `/renderers/cratis-mui/iframe.html?id=${storyId}`],
    ])('should fail a direct preview that does not keep %s', (_, previewRewritesTo) => {
        run(composedStorybook({ previewRewritesTo })).should.deep.equal({
            status: 1,
            stdout: [
                ...verifiedUnsupported,
                ...verifiedManagerLinks,
                `Verified iframe-embedded composed manager: ${managerLink('cratis-mui', true)} -> cratis-mui / ${storyId}.`,
            ],
            error: `cratis-built-in direct preview (${previewLink('cratis-built-in')}) did not resolve 'cratis-built-in' story '${storyId}': Preview URL did not preserve 'cratis-built-in' and '${storyId}'.`,
        });
    }, 120_000);
});
