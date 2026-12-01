// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import assert from 'node:assert/strict';
import path from 'node:path';
import {
    decodedMappings,
    originalPositionFor,
    TraceMap,
} from '@jridgewell/trace-mapping';

const archiveRoot = 'package/';
const esmPrefix = `${archiveRoot}dist/esm/`;
const mappingReference = /\/\/# sourceMappingURL=([^\r\n]+)/u;

function text(entries, entry) {
    const content = entries.get(entry);
    assert.ok(content, `Missing packed file ${entry}`);
    return content.toString('utf8');
}

function mapFor(entries, entry) {
    const generated = text(entries, entry);
    const reference = generated.match(mappingReference)?.[1];
    assert.ok(reference, `${entry} has no sourceMappingURL`);
    const mapEntry = path.posix.normalize(
        path.posix.join(path.posix.dirname(entry), reference),
    );
    assert.ok(mapEntry.startsWith(archiveRoot), `${entry} has an unsafe map reference`);
    const map = JSON.parse(text(entries, mapEntry));
    assert.equal(map.version, 3, `${mapEntry} has an invalid version`);
    assert.equal(typeof map.mappings, 'string', `${mapEntry} has no mappings`);
    decodedMappings(new TraceMap(map));
    return { generated, map, mapEntry };
}

const isEsmEntry = (entry) => entry.startsWith(esmPrefix);
const isGeneratedEsmEntry = (entry) => isEsmEntry(entry) && /\.(?:js|d\.ts)$/u.test(entry);
const isDeclaration = (entry) => entry.endsWith('.d.ts');

function assertSourcesResolve(entries, map, mapEntry) {
    for (const [index, source] of map.sources.entries()) {
        const resolved = path.posix.normalize(
            path.posix.join(
                path.posix.dirname(mapEntry),
                map.sourceRoot ?? '',
                source,
            ),
        );
        assert.ok(
            entries.has(resolved) || typeof map.sourcesContent?.[index] === 'string',
            `${mapEntry} cannot resolve source ${source} in the archive and has no sourcesContent`,
        );
    }
}

function assertGeneratedMapContent(entries, entry) {
    const { map, mapEntry } = mapFor(entries, entry);
    if (!isDeclaration(entry)) {
        assertSourcesResolve(entries, map, mapEntry);
        return;
    }
    assert.ok(
        !Object.hasOwn(map, 'sourcesContent'),
        `${mapEntry} must not embed sourcesContent in a declaration map`,
    );
    // Declaration maps remain useful when the original sources exist in a linked workspace.
}

/** Check one generated file's map and report whether it is a rewritten file that has one. */
function isCheckedRewrittenFile(entries, entry, rewrittenFiles) {
    if (!text(entries, entry).match(mappingReference)) {
        assert.ok(!rewrittenFiles.has(entry), `${entry} was rewritten without a map`);
        return false;
    }
    assertGeneratedMapContent(entries, entry);
    return rewrittenFiles.has(entry);
}

function assertMapsReferenced(entries) {
    for (const entry of entries.keys()) {
        if (!isEsmEntry(entry) || !entry.endsWith('.map')) continue;
        const generatedEntry = entry.slice(0, -4);
        assert.ok(entries.has(generatedEntry), `${entry} is orphaned`);
        assert.ok(
            text(entries, generatedEntry).includes(path.posix.basename(entry)),
            `${entry} is unreferenced`,
        );
    }
}

function assertEveryRewrittenFileChecked(counts, rewrittenFiles) {
    assert.equal(
        counts.rewrittenJavaScript + counts.rewrittenDeclarations,
        rewrittenFiles.size,
        'Not every rewritten file was found in the packed artifact',
    );
    assert.ok(counts.rewrittenJavaScript > 0, 'No rewritten JavaScript was checked');
    assert.ok(counts.rewrittenDeclarations > 0, 'No rewritten declarations were checked');
}

/** Verify the references and original source bytes of every map actually shipped. */
export function assertPackedSourceMaps(entries, rewrittenFiles) {
    const counts = { rewrittenJavaScript: 0, rewrittenDeclarations: 0 };
    for (const entry of entries.keys()) {
        if (!isGeneratedEsmEntry(entry) || !isCheckedRewrittenFile(entries, entry, rewrittenFiles)) continue;
        counts[isDeclaration(entry) ? 'rewrittenDeclarations' : 'rewrittenJavaScript']++;
    }
    assertMapsReferenced(entries);
    assertEveryRewrittenFileChecked(counts, rewrittenFiles);
    return counts;
}

const describeToken = ({ entry, token, line, column }) => `${entry}:${line}:${column} (${token})`;

function assertExactSegment(traceMap, at) {
    assert.ok(
        decodedMappings(traceMap)[at.line - 1]?.some(
            (segment) => segment[0] === at.column,
        ),
        `${describeToken(at)} has no exact segment`,
    );
}

function assertOriginalPosition(traceMap, at, expected) {
    const position = originalPositionFor(traceMap, {
        line: at.line,
        column: at.column,
    });
    assert.deepEqual(
        { source: position.source, line: position.line, column: position.column },
        expected,
        `${describeToken(at)} has a stale or incorrect source mapping`,
    );
}

/** Check an exact original source position, not merely whether the map parses or has a segment. */
export function assertMappedToken(
    entries,
    entry,
    token,
    generatedLine,
    sourceEntry,
    sourceLine,
    sourceColumn,
    tokenOffset = 0,
) {
    const { generated, map } = mapFor(entries, entry);
    const line = generated.split('\n')[generatedLine - 1];
    assert.ok(line !== undefined, `${entry} has no line ${generatedLine}`);
    const column = line.indexOf(token);
    assert.ok(column >= 0, `${entry}:${generatedLine} is missing ${token}`);
    const traceMap = new TraceMap(map);
    const at = { entry, token, line: generatedLine, column: column + tokenOffset };
    if (tokenOffset) assertExactSegment(traceMap, at);
    assertOriginalPosition(traceMap, at, {
        source: path.posix.relative(path.posix.dirname(entry), sourceEntry),
        line: sourceLine,
        column: sourceColumn,
    });
}
