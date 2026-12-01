// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';
import {
    AGGREGATE_STYLES_FILE,
    areaStylesheetsForExports,
    BASE_STYLES_FILE,
    expectedStyleExports,
    parseStyleManifest,
} from '../../Source/scripts/lib/area-stylesheets.mjs';

/** Stylesheets that are entry points or token layers in their own right, not component rules. */
const STANDALONE_STYLESHEETS = new Set([
    'tailwind.css',
    'tailwind-utilities.css',
    'tokens.css',
    'theme.css',
    'designsystemet.css',
    'styles.css',
]);

/** Directories that never hold shipped component CSS. */
const NON_SOURCE_DIRECTORIES = new Set([
    'node_modules',
    'dist',
    'storybook-static',
    '.storybook',
    'wwwroot',
]);

/** Stylesheet exports that are copied as-is rather than derived from the component areas. */
const STANDALONE_STYLE_EXPORTS = new Set(['./tokens', './theme', './themes/designsystemet']);

/** Whether a file name is a component stylesheet rather than a CSS module or a standalone sheet. */
function isComponentStylesheet(name) {
    if (!name.endsWith('.css') || name.endsWith('.module.css')) return false;
    return !STANDALONE_STYLESHEETS.has(name);
}

/** Every `.css` file under the package source that is expected to reach the published bundle. */
function findComponentStylesheets(sourceDir, directory = sourceDir, found = []) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (entry.isDirectory()) {
            if (NON_SOURCE_DIRECTORIES.has(entry.name)) continue;
            findComponentStylesheets(sourceDir, join(directory, entry.name), found);
        } else if (isComponentStylesheet(entry.name)) {
            found.push(join(directory, entry.name));
        }
    }
    return found;
}

/** One manifest entry rendered the way it appears inside the published stylesheets. */
const renderStyleEntry = ({ specifier, file }) =>
    `/* ── ${specifier} ─────────────────────────────────────── */\n${readFileSync(file, 'utf8')}`;

/**
 * Resolves the `@import` statements in `styles.css` into one flat stylesheet.
 *
 * A relative specifier is read from disk; a bare one (`allotment/dist/style.css`) is resolved
 * through Node from the package root, so a third-party stylesheet the components depend on ships
 * inside ours rather than being something the consumer has to know to import.
 *
 * @returns The concatenated CSS, and the set of relative specifiers that were inlined.
 */
function inlineStyleImports(manifest, entries) {
    const inlined = new Set(
        entries.filter(({ isRelative }) => isRelative).map(({ file }) => file),
    );

    // Keep the manifest's own header comment, then replace each @import with the file it names.
    let css = '';
    let cursor = 0;
    for (const entry of entries) {
        css += manifest.slice(cursor, entry.index) + renderStyleEntry(entry);
        cursor = entry.index + entry.statement.length;
    }

    return { css: css + manifest.slice(cursor), inlined };
}

/** Compiles the Tailwind utilities this package's own JSX uses. */
async function compileTailwind(sourceDir, esmPath) {
    const { default: postcss } = await import('postcss');
    const { default: tailwindcss } = await import('@tailwindcss/postcss');
    const { default: autoprefixer } = await import('autoprefixer');

    const tailwindEntry = resolve(sourceDir, 'tailwind.css');
    return postcss([
        tailwindcss({ base: sourceDir }),
        autoprefixer,
    ]).process(readFileSync(tailwindEntry, 'utf8'), {
        from: tailwindEntry,
        to: resolve(esmPath, 'styles.css'),
    });
}

/** Component stylesheets on disk that `styles.css` does not import, relative to the source. */
function missingComponentStylesheets(sourceDir, inlined) {
    return findComponentStylesheets(sourceDir)
        .filter((file) => !inlined.has(file))
        .map((file) => relative(sourceDir, file));
}

/** Writes the aggregate `styles.css`: the Tailwind utilities followed by every component sheet. */
function writeAggregateStylesheet(esmPath, tailwindCss, components, inlined) {
    const outputFile = resolve(esmPath, AGGREGATE_STYLES_FILE);
    mkdirSync(dirname(outputFile), { recursive: true });
    writeFileSync(
        outputFile,
        `${tailwindCss}\n@layer cratis-components {\n${components}\n}\n`,
    );
    console.log(
        `✓ Bundled Tailwind utilities + ${inlined.size} component stylesheet(s) → dist/esm/styles.css`,
    );
}

/** Renders one self-contained per-area stylesheet. */
const renderAreaStylesheet = (pkg, sheet) =>
    `@layer cratis-components {\n` +
    `/* ${sheet.stylesSubpath.replace(/^\.\//u, `${pkg.name}/`)} — requires ` +
    `${pkg.name}/styles/base. Areas: ${sheet.areas.join(', ')}. */\n` +
    `${sheet.entries.map(renderStyleEntry).join('\n')}\n}\n`;

/** Writes the shared base layer and one stylesheet per JavaScript subpath; returns the sheets. */
function writeAreaStylesheets(pkg, esmPath, tailwindCss, entries) {
    // The shared base every per-area consumer imports once: the compiled Tailwind theme
    // and prefixed utility output, which is generated from the whole package's JSX and so
    // belongs to no single area, plus the statement that fixes cascade-layer order. Byte
    // for byte the same prefix the aggregate already carries, so the two cannot diverge.
    writeFileSync(resolve(esmPath, BASE_STYLES_FILE), `${tailwindCss}\n`);

    const sheets = areaStylesheetsForExports(pkg, esmPath, entries);
    const emitted = sheets.filter((sheet) => !sheet.aliasOf);
    for (const sheet of emitted) {
        writeFileSync(resolve(esmPath, sheet.fileName), renderAreaStylesheet(pkg, sheet));
    }
    console.log(
        `✓ Emitted ${BASE_STYLES_FILE} + ${emitted.length} per-area stylesheet(s)`,
    );
    return sheets;
}

/** Differences between the stylesheet exports `package.json` declares and the ones the build emits. */
function styleExportDrift(pkg, sheets) {
    const expected = expectedStyleExports(sheets);
    const declared = new Map(
        Object.entries(pkg.exports ?? {}).filter(([, target]) =>
            String(target).endsWith('.css'),
        ),
    );
    const isUndeclared = (subpath) =>
        !expected.has(subpath) && !STANDALONE_STYLE_EXPORTS.has(subpath);
    return [
        ...[...expected]
            .filter(([subpath, target]) => declared.get(subpath) !== target)
            .map(([subpath, target]) => `missing/incorrect '${subpath}': ${target}`),
        ...[...declared.keys()]
            .filter(isUndeclared)
            .map((subpath) => `undeclared stylesheet export '${subpath}'`),
    ];
}

/**
 * Rollup plugin that produces the single published stylesheet, `dist/esm/styles.css`:
 * the compiled Tailwind utilities followed by every component stylesheet named in
 * `Source/styles.css`.
 *
 * Two things drive this shape.
 *
 * **Tailwind** — the utility classes (`p-2`, `gap-1`, `w-10`, …) only exist in this package's
 * source JSX. A consuming app's own Tailwind build would never generate them, because
 * `node_modules` is excluded from content scanning. So they are compiled here and shipped.
 *
 * **Component CSS** — it used to travel as `import './Foo.css'` inside each component, relying on
 * Rollup keeping CSS imports external and the consumer's bundler injecting them. That works in a
 * bundler and fails in Node: a `.css` specifier in the module graph is `ERR_UNKNOWN_FILE_EXTENSION`
 * for the ESM loader, so every published subpath that reached one was unimportable
 * (Cratis/Components#118). Folding the rules into this one entry point takes CSS out of the
 * JavaScript graph entirely, at the cost of one explicit `import '@cratis/components/styles'` in
 * the consuming app — which is documented in MIGRATION.md as a breaking change.
 *
 * The plugin also fails the build when a component stylesheet exists that `styles.css` does not
 * import, so a new component's rules cannot silently go missing from the published package.
 *
 * Alongside the aggregate it emits the per-area entry points of Cratis/Components#301 — a shared
 * `styles.base.css` plus one self-contained `styles.<Subpath>.css` per JavaScript subpath — and
 * fails the build when `Source/package.json`'s stylesheet exports have drifted from that derived
 * set. See `Source/scripts/lib/area-stylesheets.mjs` for how the mapping is derived.
 */
export function bundleStyles(sourceDir, esmPath, pkg) {
    let hasRun = false;
    return {
        name: 'bundle-styles',
        async closeBundle() {
            if (hasRun) return;
            hasRun = true;

            const tailwind = await compileTailwind(sourceDir, esmPath);

            const { manifest, entries } = parseStyleManifest(resolve(sourceDir, 'styles.css'));
            const { css: components, inlined } = inlineStyleImports(manifest, entries);

            const missing = missingComponentStylesheets(sourceDir, inlined);
            if (missing.length > 0) {
                this.error(
                    `${missing.length} component stylesheet(s) are not imported by Source/styles.css, so their rules ` +
                        `would not ship in @cratis/components/styles:\n  ${missing.join('\n  ')}\n` +
                        'Add an @import for each to Source/styles.css.',
                );
            }

            writeAggregateStylesheet(esmPath, tailwind.css, components, inlined);
            const sheets = writeAreaStylesheets(pkg, esmPath, tailwind.css, entries);

            const drift = styleExportDrift(pkg, sheets);
            if (drift.length > 0) {
                this.error(
                    `Source/package.json's stylesheet exports do not match what the build emits:\n  ${drift.join('\n  ')}`,
                );
            }
        },
    };
}
