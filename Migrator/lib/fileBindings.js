// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { resolve, sep } from 'node:path';
import ts from 'typescript';

/** Bind the provided source only; comparing local import symbols does not need dependency resolution. */
export function createFileChecker(sourceFile) {
    const options = { allowJs: true, noLib: true, noResolve: true, types: [] };
    const fileName = resolve(sourceFile.fileName).replaceAll(sep, '/');
    const host = {
        getSourceFile: (name) => name === fileName ? sourceFile : undefined,
        getDefaultLibFileName: () => 'lib.d.ts',
        getCurrentDirectory: () => '/',
        getCanonicalFileName: (name) => name,
        getNewLine: () => '\n',
        useCaseSensitiveFileNames: () => true,
        fileExists: (name) => name === fileName,
        readFile: (name) => name === fileName ? sourceFile.text : undefined,
        writeFile: () => { throw new Error('The binding host cannot emit files.'); },
    };
    return ts.createProgram([fileName], options, host).getTypeChecker();
}
