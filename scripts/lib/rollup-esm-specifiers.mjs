// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { encode } from '@jridgewell/sourcemap-codec';
import { decodedMappings, TraceMap } from '@jridgewell/trace-mapping';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, relative, resolve, sep } from 'path';
import ts from 'typescript';
import {
    findEmittedModules,
    moduleSpecifiers,
    resolvedRelativeSpecifier,
} from './rollup-module-specifiers.mjs';

const sourceMapReference = /\/\/# sourceMappingURL=([^\r\n]+)/u;

export const rewrittenSourceMapsManifest = (sourceDir) =>
    resolve(sourceDir, 'node_modules/.cache/cratis-components/rewritten-source-maps.json');

export function readRewrittenSourceMaps(manifestPath) {
    const message = 'Rewritten source maps manifest is missing or empty. Run a clean build in Source: yarn prepare.';
    if (!existsSync(manifestPath)) throw new Error(message);
    const files = JSON.parse(readFileSync(manifestPath, 'utf8'));
    if (!Array.isArray(files) || files.length === 0) throw new Error(message);
    return files;
}

/** Parses an emitted module or declaration file with parent pointers. */
const parseEmittedModule = (file, source) =>
    ts.createSourceFile(
        file,
        source,
        ts.ScriptTarget.Latest,
        true,
        file.endsWith('.d.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS,
    );

/** The relative specifiers in a module that Node's ESM loader cannot resolve as written. */
function specifierReplacements(file, sourceFile) {
    return moduleSpecifiers(sourceFile)
        .map((node) => ({
            start: node.getStart(sourceFile) + 1,
            end: node.getEnd() - 1,
            specifier: resolvedRelativeSpecifier(file, node.text),
            original: node.text,
        }))
        .filter(({ specifier, original }) => specifier !== original);
}

/** The source map a module references, failing when a module that needs rewriting has none. */
function sourceMapFileFor(file, source, hasReplacements) {
    const reference = source.match(sourceMapReference)?.[1];
    if (reference) return resolve(dirname(file), reference);
    if (hasReplacements) throw new Error(`Missing source map for ${file}`);
    return undefined;
}

/** One replacement expressed as a column edit on a single generated line. */
function lineEdit(file, sourceFile, { start, end, specifier }) {
    const startPosition = sourceFile.getLineAndCharacterOfPosition(start);
    const endPosition = sourceFile.getLineAndCharacterOfPosition(end);
    if (startPosition.line !== endPosition.line)
        throw new Error(`Multiline specifier rewrite in ${file}`);
    return {
        line: startPosition.line,
        start: startPosition.character,
        end: endPosition.character,
        length: specifier.length,
    };
}

/** The column edits of every replacement, grouped by generated line and ordered by column. */
function editsByLine(file, sourceFile, replacements) {
    const edits = new Map();
    for (const replacement of replacements) {
        const edit = lineEdit(file, sourceFile, replacement);
        edits.set(edit.line, [...(edits.get(edit.line) ?? []), edit]);
    }
    for (const lineEdits of edits.values())
        lineEdits.sort((left, right) => left.start - right.start);
    return edits;
}

/** Where a generated column lands once the line's earlier edits have been applied. */
function shiftedColumn(column, edits) {
    let shift = 0;
    for (const edit of edits) {
        if (column >= edit.end) {
            shift += edit.length - (edit.end - edit.start);
            continue;
        }
        // A segment inside replaced text cannot retain its column.
        return column > edit.start ? edit.start + shift : column + shift;
    }
    return column + shift;
}

/** The original map's decoded segments with their generated columns shifted past the edits. */
function shiftedMappings(originalMap, edits) {
    return decodedMappings(new TraceMap(originalMap)).map((segments, line) => {
        const lineEdits = edits.get(line) ?? [];
        return segments.map(([column, ...originalPosition]) => [
            shiftedColumn(column, lineEdits),
            ...originalPosition,
        ]);
    });
}

/** The source text with every replacement applied, last first so earlier offsets stay valid. */
const applyReplacements = (source, replacements) =>
    replacements
        .sort((left, right) => right.start - left.start)
        .reduce(
            (rewritten, { start, end, specifier }) =>
                rewritten.slice(0, start) + specifier + rewritten.slice(end),
            source,
        );

/**
 * TypeScript's language service ignores declaration maps with embedded source content. Leave
 * declaration sources pointing at the files on disk; only JS maps need embedded content because
 * Source/*.ts(x) is absent from the archive.
 */
function embedSourcesContent(file, map, mapFile) {
    if (file.endsWith('.d.ts')) {
        delete map.sourcesContent;
        return;
    }
    map.sourcesContent = map.sources.map(
        (specifier, index) =>
            map.sourcesContent?.[index] ??
            readFileSync(resolve(dirname(mapFile), map.sourceRoot ?? '', specifier), 'utf8'),
    );
}

/** Rewrites one emitted module's relative specifiers and keeps its source map aligned. */
function rewriteEmittedModule(file, esmPath, rewrittenFiles) {
    const source = readFileSync(file, 'utf8');
    const sourceFile = parseEmittedModule(file, source);
    const replacements = specifierReplacements(file, sourceFile);
    const mapFile = sourceMapFileFor(file, source, replacements.length > 0);
    if (!mapFile) return;

    const originalMap = JSON.parse(readFileSync(mapFile, 'utf8'));
    let outputMap = originalMap;
    if (replacements.length) {
        const edits = editsByLine(file, sourceFile, replacements);
        outputMap = { ...originalMap, mappings: encode(shiftedMappings(originalMap, edits)) };
        writeFileSync(file, applyReplacements(source, replacements));
        rewrittenFiles.add(relative(esmPath, file).replaceAll('\\', '/'));
    }

    embedSourcesContent(file, outputMap, mapFile);
    writeFileSync(mapFile, JSON.stringify(outputMap));
}

/** Merges this run's rewritten files into the manifest, keeping only files still emitted. */
function recordRewrittenFiles(manifestPath, esmPath, rewrittenFiles) {
    const previous = existsSync(manifestPath)
        ? JSON.parse(readFileSync(manifestPath, 'utf8'))
        : [];
    const distDir = resolve(esmPath);
    const isEmitted = (file) => {
        const emitted = resolve(distDir, file);
        return emitted.startsWith(`${distDir}${sep}`) && existsSync(emitted);
    };
    const merged = [...new Set([...previous, ...rewrittenFiles])].filter(isEmitted).sort();
    mkdirSync(dirname(manifestPath), { recursive: true });
    writeFileSync(manifestPath, JSON.stringify(merged));
}

/**
 * Rollup's JS maps and TypeScript's declaration maps both precede this Node ESM specifier
 * rewrite. Shift the original generated segments directly, retaining even end-of-line
 * segments. Rollup does not emit declarations, so this pass must handle both kinds of output.
 * The optional manifest lives outside dist and records only files this pass actually edits.
 */
export function fixRelativeEsmSpecifiers(esmPath, manifestPath) {
    const rewrittenFiles = new Set();
    return {
        name: 'fix-relative-esm-specifiers',
        rewrittenFiles,
        closeBundle() {
            for (const file of findEmittedModules(esmPath)) {
                rewriteEmittedModule(file, esmPath, rewrittenFiles);
            }
            if (manifestPath) recordRewrittenFiles(manifestPath, esmPath, rewrittenFiles);
        },
    };
}
