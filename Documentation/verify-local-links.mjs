// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const markdownExtensions = new Set(['.md', '.mdx']);
const ignoredDirectoryNames = new Set(['.yarn', 'coverage', 'dist', 'node_modules', 'storybook-static']);
const selfTestMode = process.argv[2] === '--self-test';
const documentationRoot = path.resolve(selfTestMode
    ? path.dirname(fileURLToPath(import.meta.url))
    : (process.argv[2] ?? path.dirname(fileURLToPath(import.meta.url))));
const counts = {
    files: 0,
    local: 0,
    siteRoutes: 0,
    externalHttp: 0,
    localhost: 0,
    otherSchemes: 0
};
const failures = [];
const anchorsByFile = new Map();
const keepScanning = Symbol('keep scanning');
const enclosedDestinationBreaks = new Set(['\n', '\r', '<']);
const bracketDepthChanges = new Map([['[', 1], [']', -1]]);
const parenthesisDepthChanges = new Map([['(', 1], [')', -1]]);
const titleClosings = new Map([['"', '"'], ["'", "'"], ['(', ')']]);
const quoteCharacters = new Set(['"', "'"]);
const tagMarkupReaders = new Map([
    ['{', tag => { tag.braceDepth += 1; }],
    ['}', tag => { tag.braceDepth = Math.max(tag.braceDepth - 1, 0); }],
    ['<', tag => { tag.depth += 1; }],
    ['>', closeTag]
]);

if (selfTestMode) {
    runSelfTests();
} else {
    verifyDocumentation();
}

function verifyDocumentation() {
    const markdownFiles = findMarkdownFiles(documentationRoot);
    counts.files = markdownFiles.length;

    for (const sourceFile of markdownFiles) {
        checkFile(sourceFile);
    }

    console.log(`Markdown files scanned: ${counts.files}`);
    console.log(`Local links checked: ${counts.local}`);
    console.log('Intentional exclusions:');
    console.log(`  Documentation-site root routes: ${counts.siteRoutes}`);
    console.log(`  External HTTP(S) links: ${counts.externalHttp}`);
    console.log(`  Localhost HTTP(S) links: ${counts.localhost}`);
    console.log(`  Other non-file URI schemes: ${counts.otherSchemes}`);

    if (counts.files === 0) {
        failures.push('No Markdown files were found.');
    }
    if (counts.local === 0) {
        failures.push('No local links were found; refusing to report a vacuous successful scan.');
    }

    if (failures.length > 0) {
        console.error('');
        console.error(`Broken local links: ${failures.length}`);
        for (const failure of failures) {
            console.error(`  ${failure}`);
        }
        process.exitCode = 1;
    } else {
        console.log('Broken local links: 0');
    }
}

function runSelfTests() {
    const destinations = [];
    collectInlineLinkDestinations([
        '[escaped](guide\\(advanced\\).md#A\\-heading)',
        '[nested [label]](<route with spaces.mdx#anchor>)',
        '[title](route/index "A (title)")'
    ].join('\n'), destinations);

    assertSelfTest(
        destinations.map(destination => destination.target).join('|') ===
            'guide(advanced).md#A-heading|route with spaces.mdx#anchor|route/index',
        'escaped, nested, and titled inline destinations are parsed incorrectly'
    );

    const malformedHeading = 'Safe <<span data-label=">">Injected</span>> Heading';
    assertSelfTest(
        slugifyHeading(malformedHeading) === 'safe-heading',
        'nested HTML can bypass heading normalization'
    );
    assertSelfTest(
        slugifyHeading('Use <code>Canvas</code> &amp; Data') === 'use-canvas-data',
        'valid inline HTML is stripped incorrectly'
    );

    const malformedDestination = `[malformed](${'\\x'.repeat(100_000)}`;
    const malformedDestinations = [];
    const startedAt = process.hrtime.bigint();
    collectInlineLinkDestinations(malformedDestination, malformedDestinations);
    const elapsedMilliseconds = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    assertSelfTest(malformedDestinations.length === 0, 'a malformed destination was accepted');
    assertSelfTest(elapsedMilliseconds < 2_000, `malformed destination parsing took ${elapsedMilliseconds.toFixed(1)} ms`);

    console.log(`Self-test passed: adversarial destination parsed in ${elapsedMilliseconds.toFixed(1)} ms; nested heading markup normalized.`);
}

function assertSelfTest(condition, message) {
    if (!condition) {
        throw new Error(`Self-test failed: ${message}`);
    }
}

function findMarkdownFiles(root) {
    const files = [];

    function visit(directory) {
        const entries = fs.readdirSync(directory, { withFileTypes: true })
            .sort((left, right) => left.name.localeCompare(right.name));

        for (const entry of entries) {
            const entryPath = path.join(directory, entry.name);
            if (entry.isDirectory()) {
                if (ignoredDirectoryNames.has(entry.name)) continue;
                visit(entryPath);
            } else if (entry.isFile() && markdownExtensions.has(path.extname(entry.name).toLowerCase())) {
                files.push(entryPath);
            }
        }
    }

    visit(root);
    return files;
}

function checkFile(sourceFile) {
    const content = fs.readFileSync(sourceFile, 'utf8');
    const linkContent = maskInlineCode(maskFencedCode(content));
    const references = readReferenceDefinitions(maskFencedCode(content));
    const destinations = [];

    collectInlineLinkDestinations(linkContent, destinations);

    const referenceLinkPattern = /!?\[([^\]\n]+)\]\[([^\]\n]*)\]/g;
    collectMatches(linkContent, referenceLinkPattern, destinations, match => {
        const referenceName = normalizeReferenceName(match[2] || match[1]);
        const definition = references.get(referenceName);
        if (!definition) {
            failures.push(`${displayPath(sourceFile)}:${lineNumberAt(content, match.index)} unresolved reference link "${referenceName}"`);
            return undefined;
        }
        return definition;
    });

    const htmlLinkPattern = /\b(?:href|src|link)\s*=\s*(['"])(.*?)\1/g;
    collectMatches(linkContent, htmlLinkPattern, destinations, match => match[2]);

    destinations.sort((left, right) => left.index - right.index);
    for (const destination of destinations) {
        checkDestination(sourceFile, content, destination);
    }
}

function collectInlineLinkDestinations(content, destinations) {
    let position = 0;
    while (position < content.length) {
        if (content[position] === '\\') {
            position += 2;
            continue;
        }
        if (content[position] !== '[') {
            position += 1;
            continue;
        }

        const parsedLink = parseInlineLink(content, position);
        if (!parsedLink) {
            position += 1;
            continue;
        }

        const linkIndex = position > 0 && content[position - 1] === '!' ? position - 1 : position;
        destinations.push({ index: linkIndex, target: unescapeMarkdown(parsedLink.target.trim()) });
        position = parsedLink.end;
    }
}

/**
 * Visits each character from start, skipping backslash escapes, until visit returns anything but keepScanning.
 * Returns that outcome, or undefined when the content ends first.
 */
function scanUnescaped(content, start, visit) {
    for (let position = start; position < content.length; position += 1) {
        if (content[position] === '\\') {
            position += 1;
            continue;
        }
        const outcome = visit(content[position], position);
        if (outcome !== keepScanning) {
            return outcome;
        }
    }
    return undefined;
}

function parseInlineLink(content, labelStart) {
    let bracketDepth = 1;
    const labelEnd = scanUnescaped(content, labelStart + 1, (character, position) => {
        bracketDepth += bracketDepthChanges.get(character) ?? 0;
        return bracketDepth === 0 ? position + 1 : keepScanning;
    });

    if (labelEnd === undefined || content[labelEnd] !== '(') {
        return undefined;
    }

    return parseInlineDestination(content, labelEnd);
}

function parseInlineDestination(content, openingParenthesis) {
    const destinationStart = skipMarkdownWhitespace(content, openingParenthesis + 1);
    return content[destinationStart] === '<'
        ? parseEnclosedDestination(content, destinationStart + 1)
        : parseBareDestination(content, destinationStart);
}

function parseEnclosedDestination(content, enclosedStart) {
    return scanUnescaped(content, enclosedStart, (character, position) => {
        if (character === '>') {
            return finishInlineDestination(content, position + 1, enclosedStart, position);
        }
        return enclosedDestinationBreaks.has(character) ? undefined : keepScanning;
    });
}

function parseBareDestination(content, destinationStart) {
    let parenthesisDepth = 0;
    return scanUnescaped(content, destinationStart, (character, position) => {
        if (isMarkdownWhitespace(character)) {
            return parenthesisDepth === 0
                ? finishInlineDestination(content, position, destinationStart, position)
                : undefined;
        }
        if (character === ')' && parenthesisDepth === 0) {
            return inlineDestination(content, destinationStart, position, position + 1);
        }
        parenthesisDepth += parenthesisDepthChanges.get(character) ?? 0;
        return keepScanning;
    });
}

function finishInlineDestination(content, tailStart, destinationStart, destinationEnd) {
    const titleStart = skipMarkdownWhitespace(content, tailStart);
    const closingParenthesis = content[titleStart] === ')' ? titleStart : findTitleEnd(content, tailStart, titleStart);
    return content[closingParenthesis] === ')'
        ? inlineDestination(content, destinationStart, destinationEnd, closingParenthesis + 1)
        : undefined;
}

/** Returns the position after the title and its trailing whitespace, or undefined without a well-formed title. */
function findTitleEnd(content, tailStart, titleStart) {
    const titleClosing = titleClosings.get(content[titleStart]);
    if (titleStart === tailStart || titleClosing === undefined) {
        return undefined;
    }

    return scanUnescaped(content, titleStart + 1, (character, position) =>
        character === titleClosing ? skipMarkdownWhitespace(content, position + 1) : keepScanning);
}

function inlineDestination(content, destinationStart, destinationEnd, end) {
    return {
        target: content.slice(destinationStart, destinationEnd),
        end
    };
}

function skipMarkdownWhitespace(content, start) {
    let position = start;
    while (position < content.length && isMarkdownWhitespace(content[position])) {
        position += 1;
    }
    return position;
}

function isMarkdownWhitespace(character) {
    return character === ' ' || character === '\t' || character === '\n' || character === '\r';
}

function collectMatches(content, pattern, destinations, getTarget) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
        const target = getTarget(match);
        if (target !== undefined) {
            destinations.push({ index: match.index, target: unescapeMarkdown(target.trim()) });
        }
    }
}

function readReferenceDefinitions(content) {
    const definitions = new Map();
    const definitionPattern = /^ {0,3}\[([^\]\n]+)\]:\s*(?:<([^>\n]+)>|(\S+))/gm;
    let match;
    while ((match = definitionPattern.exec(content)) !== null) {
        definitions.set(normalizeReferenceName(match[1]), unescapeMarkdown(match[2] ?? match[3]));
    }
    return definitions;
}

function normalizeReferenceName(value) {
    return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function checkDestination(sourceFile, content, destination) {
    const target = destination.target;
    const lineNumber = lineNumberAt(content, destination.index);

    if (target.startsWith('//')) {
        counts.externalHttp += 1;
        return;
    }

    if (/^https?:\/\//i.test(target)) {
        let url;
        try {
            url = new URL(target);
        } catch {
            failures.push(`${displayPath(sourceFile)}:${lineNumber} has invalid external URL \"${target}\"`);
            return;
        }
        if (isLocalhost(url.hostname)) {
            counts.localhost += 1;
        } else {
            counts.externalHttp += 1;
        }
        return;
    }

    if (target.startsWith('/')) {
        counts.siteRoutes += 1;
        return;
    }

    if (/^[a-z][a-z\d+.-]*:/i.test(target)) {
        counts.otherSchemes += 1;
        return;
    }

    counts.local += 1;
    checkLocalDestination(sourceFile, target, lineNumber);
}

function checkLocalDestination(sourceFile, target, lineNumber) {
    const problem = findLocalDestinationProblem(sourceFile, target);
    if (problem) {
        failures.push(`${displayPath(sourceFile)}:${lineNumber} ${problem}`);
    }
}

function findLocalDestinationProblem(sourceFile, target) {
    const decoded = decodeLocalTarget(target);
    if (!decoded) {
        return `has invalid URL encoding in "${target}"`;
    }

    const unresolvedPath = decoded.path.length === 0
        ? sourceFile
        : path.resolve(path.dirname(sourceFile), decoded.path);
    if (isOutsideDocumentationRoot(path.relative(documentationRoot, unresolvedPath))) {
        return `escapes the scan root with "${target}"`;
    }

    const resolvedFile = resolveDocumentationFile(unresolvedPath);
    if (!resolvedFile) {
        return `cannot resolve "${target}"`;
    }

    if (decoded.fragment && !anchorsFor(resolvedFile).has(decoded.fragment)) {
        return `cannot find anchor "#${decoded.fragment}" in ${displayPath(resolvedFile)}`;
    }
    return undefined;
}

/** Splits a local target into its decoded path and fragment, or returns undefined when either is badly encoded. */
function decodeLocalTarget(target) {
    const { encodedPath, encodedFragment } = splitLocalTarget(target);
    try {
        return {
            path: decodeURIComponent(encodedPath),
            fragment: encodedFragment === undefined ? undefined : decodeURIComponent(encodedFragment)
        };
    } catch {
        return undefined;
    }
}

function splitLocalTarget(target) {
    const hashIndex = target.indexOf('#');
    const queryIndex = target.indexOf('?');
    const pathEnd = [hashIndex, queryIndex].filter(index => index >= 0)
        .reduce((current, index) => Math.min(current, index), target.length);
    return {
        encodedPath: target.slice(0, pathEnd),
        encodedFragment: hashIndex >= 0
            ? target.slice(hashIndex + 1, queryIndex > hashIndex ? queryIndex : target.length)
            : undefined
    };
}

function isOutsideDocumentationRoot(relativeToDocumentation) {
    return isParentPath(relativeToDocumentation) || path.isAbsolute(relativeToDocumentation);
}

function isParentPath(relativePath) {
    return relativePath === '..' || relativePath.startsWith(`..${path.sep}`);
}

function resolveDocumentationFile(unresolvedPath) {
    const candidates = [unresolvedPath];
    if (path.extname(unresolvedPath) === '') {
        candidates.push(`${unresolvedPath}.md`, `${unresolvedPath}.mdx`);
    }
    candidates.push(path.join(unresolvedPath, 'index.md'), path.join(unresolvedPath, 'index.mdx'));

    return candidates.find(candidate => isExactCaseFile(candidate));
}

function isExactCaseFile(candidate) {
    const relative = path.relative(documentationRoot, candidate);
    if (relative === '' || isOutsideDocumentationRoot(relative)) {
        return false;
    }

    let current = documentationRoot;
    for (const segment of relative.split(path.sep)) {
        if (!directoryHasEntry(current, segment)) {
            return false;
        }
        current = path.join(current, segment);
    }

    return isFile(current);
}

/** Compares entry names exactly, so a link with the wrong case fails on case-insensitive file systems too. */
function directoryHasEntry(directory, name) {
    try {
        return fs.readdirSync(directory).includes(name);
    } catch {
        return false;
    }
}

function isFile(file) {
    try {
        return fs.statSync(file).isFile();
    } catch {
        return false;
    }
}

function anchorsFor(file) {
    if (anchorsByFile.has(file)) {
        return anchorsByFile.get(file);
    }

    const content = maskFencedCode(fs.readFileSync(file, 'utf8'));
    const anchors = new Set();
    const slugOccurrences = new Map();
    const headingPattern = /^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/gm;
    let match;

    while ((match = headingPattern.exec(content)) !== null) {
        const baseSlug = slugifyHeading(match[1]);
        const occurrence = slugOccurrences.get(baseSlug) ?? 0;
        slugOccurrences.set(baseSlug, occurrence + 1);
        anchors.add(occurrence === 0 ? baseSlug : `${baseSlug}-${occurrence}`);
    }

    const explicitIdPattern = /\bid\s*=\s*(['"])([^'"]+)\1/g;
    while ((match = explicitIdPattern.exec(content)) !== null) {
        anchors.add(match[2]);
    }

    anchorsByFile.set(file, anchors);
    return anchors;
}

function slugifyHeading(heading) {
    return stripHeadingTags(heading)
        .replace(/&[a-z\d#]+;/gi, '')
        .trim()
        .toLowerCase()
        .replace(/[!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~]/g, '')
        .replace(/\s+/g, '-');
}

function stripHeadingTags(heading) {
    const output = [];
    const tag = { depth: 0, braceDepth: 0, quote: undefined, escaped: false, pending: [] };

    for (const character of heading) {
        if (tag.depth === 0 && character !== '<') {
            output.push(character);
        } else {
            readTagCharacter(tag, character);
        }
    }

    output.push(...tag.pending);
    return output.join('');
}

/** Advances the tag state by one character; a tag's pending text is dropped once its outermost '>' closes it. */
function readTagCharacter(tag, character) {
    tag.pending.push(character);
    if (tag.depth === 0) {
        tag.depth = 1;
    } else if (tag.escaped) {
        tag.escaped = false;
    } else if (tag.quote) {
        readQuotedTagCharacter(tag, character);
    } else {
        readTagMarkupCharacter(tag, character);
    }
}

function readQuotedTagCharacter(tag, character) {
    if (character === '\\') {
        tag.escaped = true;
    } else if (character === tag.quote) {
        tag.quote = undefined;
    }
}

function readTagMarkupCharacter(tag, character) {
    if (quoteCharacters.has(character)) {
        tag.quote = character;
        return;
    }
    tagMarkupReaders.get(character)?.(tag);
}

function closeTag(tag) {
    if (tag.depth > 1 || tag.braceDepth === 0) {
        tag.depth -= 1;
        if (tag.depth === 0) {
            tag.pending.length = 0;
        }
    }
}

function maskFencedCode(content) {
    let fenceCharacter;
    let fenceLength = 0;

    return content.split(/(?<=\n)/).map(line => {
        const opening = line.match(/^ {0,3}(`{3,}|~{3,})/);
        if (!fenceCharacter && opening) {
            fenceCharacter = opening[1][0];
            fenceLength = opening[1].length;
            return maskLine(line);
        }

        if (fenceCharacter) {
            const closingPattern = new RegExp(`^ {0,3}\\${fenceCharacter}{${fenceLength},}\\s*$`);
            const lineWithoutNewline = line.replace(/\n$/, '');
            if (closingPattern.test(lineWithoutNewline)) {
                fenceCharacter = undefined;
                fenceLength = 0;
            }
            return maskLine(line);
        }

        return line;
    }).join('');
}

function maskInlineCode(content) {
    return content.replace(/(`+)([^`\n]*?)\1/g, match => maskLine(match));
}

function maskLine(value) {
    return value.replace(/[^\n]/g, ' ');
}

function unescapeMarkdown(value) {
    return value.replace(/\\([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~_-])/g, '$1');
}

function isLocalhost(hostname) {
    const normalized = hostname.replace(/^\[|\]$/g, '').toLowerCase();
    return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1';
}

function lineNumberAt(content, index) {
    let lineNumber = 1;
    for (let position = 0; position < index; position += 1) {
        if (content.charCodeAt(position) === 10) {
            lineNumber += 1;
        }
    }
    return lineNumber;
}

function displayPath(file) {
    return path.relative(path.dirname(documentationRoot), file).split(path.sep).join('/');
}
