// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import ts from 'typescript';

/** Bind the provided source only; comparing local import symbols does not need dependency resolution. */
export function createFileChecker(sourceFile) {
    const options = { allowJs: true, noLib: true, noResolve: true, types: [] };
    const host = ts.createCompilerHost(options);
    const fileName = ts.sys.resolvePath(sourceFile.fileName);
    host.getSourceFile = (name) => name === fileName ? sourceFile : undefined;
    return ts.createProgram([fileName], options, host).getTypeChecker();
}
