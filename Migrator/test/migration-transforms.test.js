// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import ts from 'typescript';
import { transformButtonVariantTone } from '../lib/buttonVariantToneTransform.js';
import { transformChangeHandlers } from '../lib/changeHandlerTransform.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const fixture = (family, name, file) =>
    readFileSync(path.join(testDir, family, name, file), 'utf8');

const expectValidTsx = (fileName, source) => {
    const sourceFile = ts.createSourceFile(
        fileName,
        source,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
    );
    expect(sourceFile.parseDiagnostics).toEqual([]);
};

const buttonCases = [
    ['aliases-and-precedence', 0],
    ['dynamic-refusal', 2],
    ['non-components-untouched', 0],
];

const handlerCases = [
    ['aliases-and-safe-wrappers', 3],
    ['ambiguous-refusal', 2],
    ['already-semantic', 1],
];

describe('Button variant/tone transform', () => {
    it.each([
        ['Button', "import { Button } from '@cratis/components/Common';"],
        ['Common.Button', "import * as Common from '@cratis/components/Common';"],
    ])('rewrites only %s tags that use the import binding', (tag, statement) => {
        const opening = `<${tag} text/>`;
        const local = `const demo = (${tag.split('.')[0]}) => ${opening};`;
        const input = `${statement}\n${local}\nconst view = ${opening};\n`;

        const result = transformButtonVariantTone('Buttons.tsx', input);

        expect(result.text).toBe(`${statement}\n${local}\nconst view = <${tag} variant='ghost'/>;\n`);
        expect(result.diagnostics).toEqual([]);
    });

    it('migrates using only the provided source without probing the filesystem for bindings', () => {
        const fileName = path.join(testDir, 'nested', 'Buttons.tsx');
        const input = "import { Button } from '@cratis/components/Common';\nconst view = <Button text/>;\n";
        const filesystem = ['readFile', 'fileExists', 'directoryExists', 'readDirectory', 'realpath']
            .map((method) => vi.spyOn(ts.sys, method));

        try {
            const result = transformButtonVariantTone(fileName, input);

            expect(result.text).toBe(input.replace('<Button text/>', "<Button variant='ghost'/>"));
            expect(result.diagnostics).toEqual([]);
            for (const operation of filesystem) expect(operation).not.toHaveBeenCalled();
        } finally {
            for (const operation of filesystem) operation.mockRestore();
        }
    });

    it.each([
        "variant='ghost' text={record()}",
        'text link={false} outlined={++count}',
        "shape='default' rounded={appearance.rounded}",
        "tone='positive' severity={record()}",
        "tone='positive' severity={severity}",
        "tone='positive' severity={/unexpected/u}",
    ])('does not remove an evaluated prop in %s', (props) => {
        const input = `import { Button } from '@cratis/components/Common';\nconst view = <Button ${props}/>;\n`;

        const result = transformButtonVariantTone('Buttons.tsx', input);

        expect(result.text).toBe(input);
        expect(result.changed).toBe(false);
        expect(result.diagnostics).toHaveLength(1);
    });
    it('drops built-in undefined but keeps a same-named local binding for review', () => {
        const input = [
            "import { Button } from '@cratis/components/Common';",
            "const view = <Button tone='positive' severity={undefined}/>;",
            "const local = (undefined: string) => <Button tone='positive' severity={undefined}/>;",
        ].join('\n');

        const result = transformButtonVariantTone('Buttons.tsx', input);

        expect(result.text).toBe(input.replace('severity={undefined}', ''));
        expect(result.diagnostics).toHaveLength(1);
    });

    for (const [name, diagnosticCount] of buttonCases) {
        it(`matches the ${name} fixture and is idempotent`, () => {
            const input = fixture('button-fixtures', name, 'input.tsx');
            const expected = fixture('button-fixtures', name, 'expected.tsx');
            const first = transformButtonVariantTone(`${name}/input.tsx`, input);
            expect(first.text).toBe(expected);
            expect(first.diagnostics).toHaveLength(diagnosticCount);
            expectValidTsx(`${name}/expected.tsx`, first.text);

            const second = transformButtonVariantTone(`${name}/expected.tsx`, first.text);
            expect(second.text).toBe(expected);
            expect(second.changed).toBe(false);
            expect(second.diagnostics).toHaveLength(diagnosticCount);
            expect((second.text.match(/TODO\(cratis-codemod\)/gu) ?? []).length).toBe(
                (first.text.match(/TODO\(cratis-codemod\)/gu) ?? []).length,
            );
        });
    }

    it('maps every literal severity and preserves explicit new-prop precedence', () => {
        const input = [
            "import { Button } from '@cratis/components/Common';",
            "const a=<Button severity='secondary'/>;",
            "const b=<Button severity='info'/>;",
            "const c=<Button severity='help'/>;",
            "const d=<Button severity='success'/>;",
            "const e=<Button severity='warn'/>;",
            "const f=<Button severity='danger'/>;",
            "const g=<Button severity='contrast' text/>;",
            'const h=<Button variant={variant} link={dynamic} tone={tone} severity={severity} shape={shape} rounded={dynamic}/>;',
            '',
        ].join('\n');
        const result = transformButtonVariantTone('Buttons.tsx', input);

        expect(result.diagnostics).toHaveLength(1);
        expect(result.text).toContain("tone='neutral'");
        expect(result.text).toContain("tone='accent'");
        expect(result.text).toContain("tone='positive'");
        expect(result.text).toContain("tone='caution'");
        expect(result.text).toContain("tone='critical'");
        expect(result.text).toContain("variant='ghost'");
        expect(result.text).toContain(
            'variant={/* TODO(cratis-codemod): review unsupported Button appearance props. */ variant} link={dynamic} tone={tone} severity={severity} shape={shape} rounded={dynamic}',
        );
    });

    it('preserves JavaScript truthiness for empty-string legacy booleans', () => {
        const input = [
            "import { Button } from '@cratis/components/Common';",
            "const a=<Button link='' text outlined/>;",
            "const b=<Button text={''} outlined/>;",
            'const c=<Button rounded={``}/>;',
            '',
        ].join('\n');
        const result = transformButtonVariantTone('Buttons.tsx', input);

        expect(result.diagnostics).toEqual([]);
        expect(result.text).toContain("const a=<Button variant='ghost'  />;");
        expect(result.text).toContain("const b=<Button variant='outline' />;");
        expect(result.text).toContain('const c=<Button />;');
        expectValidTsx('Buttons.tsx', result.text);
    });

    it('supports a package override without touching the default package', () => {
        const input =
            "import { Button as B } from '@example/ui/Common';\nimport { Button } from '@cratis/components/Common';\nconst x=<><B text/><Button text/></>;\n";
        const result = transformButtonVariantTone('Buttons.tsx', input, {
            packageName: '@example/ui',
        });
        expect(result.text).toContain("<B variant='ghost'/>");
        expect(result.text).toContain('<Button text/>');
    });
});

describe('change-handler transform', () => {
    it.each([
        ['Input', "import { InputTextField as Input } from '@cratis/components/CommandForm';"],
        ['Fields.InputTextField', "import * as Fields from '@cratis/components/CommandForm';"],
    ])('rewrites only %s tags that use the import binding', (tag, statement) => {
        const opening = `<${tag} onValueChange={(event) => consume(event.target.value)}/>`;
        const local = `const demo = (${tag.split('.')[0]}) => ${opening};`;
        const input = `${statement}\n${local}\nconst view = ${opening};\n`;

        const result = transformChangeHandlers('Fields.tsx', input);

        expect(result.text).toBe(`${statement}\n${local}\nconst view = <${tag} onValueChange={(value) => consume(value)}/>;\n`);
        expect(result.diagnostics).toEqual([]);
    });

    it.each([
        'value => consume(value.value)',
        '({ value: id }) => consume(id)',
        '(value: DropdownChangeEvent) => consume(value.value)',
    ])('reports a possibly semantic Dropdown handler without rewriting it: %s', (handler) => {
        const input = [
            "import { Dropdown, type DropdownChangeEvent } from '@cratis/components/Dropdown';",
            'function Example() {',
            '    type DropdownChangeEvent = { value: string; label: string };',
            `    return <Dropdown<{ value: string; label: string }> onChange={${handler}} />;`,
            '}',
        ].join('\n');

        const result = transformChangeHandlers('Dropdowns.tsx', input);

        expect(result.text).toBe(input);
        expect(result.changed).toBe(false);
        expect(result.diagnostics).toHaveLength(1);
    });
    for (const [name, diagnosticCount] of handlerCases) {
        it(`matches the ${name} fixture and is idempotent`, () => {
            const input = fixture('change-handler-fixtures', name, 'input.tsx');
            const expected = fixture('change-handler-fixtures', name, 'expected.tsx');
            const first = transformChangeHandlers(`${name}/input.tsx`, input);
            expect(first.text).toBe(expected);
            expect(first.diagnostics).toHaveLength(diagnosticCount);
            expectValidTsx(`${name}/expected.tsx`, first.text);

            const second = transformChangeHandlers(`${name}/expected.tsx`, first.text);
            expect(second.text).toBe(expected);
            expect(second.changed).toBe(false);
            expect(second.diagnostics).toHaveLength(diagnosticCount);
            expect((second.text.match(/TODO\(cratis-codemod\)/gu) ?? []).length).toBe(
                (first.text.match(/TODO\(cratis-codemod\)/gu) ?? []).length,
            );
        });
    }

    it('refuses CommandForm onChange but rewrites supported onValueChange field callbacks', () => {
        const input = [
            "import * as F from '@cratis/components/CommandForm';",
            'const fields=<>',
            '<F.PasswordField onChange={(e)=>save(e.currentTarget.value)}/>',
            '<F.TextAreaField onChange={(e)=>save(e.target.value)}/>',
            '<F.ColorPickerField onChange={(e)=>save(e.target.value)}/>',
            '<F.CheckboxField onChange={(e)=>save(e.currentTarget.checked)}/>',
            '<F.ToggleSwitchField onValueChange={(e)=>save(e.target.checked)}/>',
            '<F.SliderField onChange={(e)=>save(e.target.valueAsNumber)}/>',
            '<F.DropdownField onChange={(e)=>save(e.value)}/>',
            '<F.MultiSelectField onChange={(e)=>save(e.value)}/>',
            '</>;',
            '',
        ].join('\n');
        const result = transformChangeHandlers('Fields.tsx', input);
        expect(result.text).toContain('<F.ToggleSwitchField onValueChange={(value)=>save(value)}/>');
        expect(result.changed).toBe(true);
        expect(result.diagnostics).toHaveLength(7);
        for (const diagnostic of result.diagnostics) {
            expect(diagnostic.message).toContain('CommandForm');
            expect(diagnostic.message).toContain('onFieldChange');
        }
    });

    it('refuses wrong payloads and multi-use native-event dependencies', () => {
        const input =
            "import { CheckboxField } from '@cratis/components/CommandForm';\nconst x=<CheckboxField onChange={(event)=>consume(event.target.value)}/>;\n";
        const result = transformChangeHandlers('Fields.tsx', input);
        expect(result.diagnostics).toHaveLength(1);
        expect(result.text).toBe(input);
        expect(result.changed).toBe(false);
        expect(result.diagnostics[0].message).toContain('onFieldChange');
        expect(result.text).toContain('event.target.value');
    });

    it('reports unsupported CommandForm field handler references without rewriting', () => {
        const input = "import { InputTextField } from '@cratis/components/CommandForm';\nconst x=<InputTextField onChange={handleChange}/>;\n";
        const result = transformChangeHandlers('Fields.tsx', input);
        expect(result.text).toBe(input);
        expect(result.diagnostics).toHaveLength(1);
        expect(result.diagnostics[0].message).toContain('onFieldChange');
    });

    it('leaves semantic onValueChange field callbacks alone', () => {
        const input = "import { ToggleSwitchField } from '@cratis/components/CommandForm';\nconst x=<ToggleSwitchField onValueChange={(value)=>consume(value)}/>;\n";
        const result = transformChangeHandlers('Fields.tsx', input);
        expect(result.text).toBe(input);
        expect(result.diagnostics).toEqual([]);
    });

    it('supports a package override', () => {
        const input =
            "import { Dropdown as D, type DropdownChangeEvent } from '@example/ui/Dropdown';\nconst x=<D onChange={(e: DropdownChangeEvent<string>)=>consume(e.value)}/>;\n";
        const result = transformChangeHandlers('Fields.tsx', input, {
            packageName: '@example/ui',
        });
        expect(result.text).toContain('(value)=>consume(value)');
        expect(result.diagnostics).toEqual([]);
    });
});
