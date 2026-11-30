// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useState, type InputHTMLAttributes } from 'react';
import type { TagGroupProps } from './TagGroup';

type EntryOptions = Required<Pick<TagGroupProps, 'value' | 'onChange' | 'separators' | 'allowDuplicates'>>;

function appendValues({ value, allowDuplicates }: Pick<EntryOptions, 'value' | 'allowDuplicates'>, candidates: string[]) {
    const next = [...value];
    for (const candidate of candidates) {
        const trimmed = candidate.trim();
        if (!trimmed) continue;
        if (!allowDuplicates && next.includes(trimmed)) continue;
        next.push(trimmed);
    }
    return next;
}

/** Escapes a separator for use inside a character class, so a `-` or `]` cannot reshape it. */
const escapeForClass = (separator: string) => separator.replace(/[\\\]^-]/gu, '\\$&');

function pasteTagValues(separators: string[], add: (candidates: string[]) => void): NonNullable<InputHTMLAttributes<HTMLInputElement>['onPaste']> {
    return (event) => {
        const text = event.clipboardData.getData('text');
        if (!separators.some((separator) => text.includes(separator))) return;
        event.preventDefault();
        add(text.split(new RegExp(`[${separators.map(escapeForClass).join('')}]`)));
    };
}

export function useTagGroupEntry({ value, onChange, separators, allowDuplicates }: EntryOptions, removeLast: () => void) {
    const [draft, setDraft] = useState('');
    const add = (candidates: string[]) => {
        const next = appendValues({ value, allowDuplicates }, candidates);
        if (next.length !== value.length) onChange(next);
        setDraft('');
    };
    const onKeyDown: InputHTMLAttributes<HTMLInputElement>['onKeyDown'] = (event) => {
        if (event.key === 'Enter' || separators.includes(event.key)) {
            event.preventDefault();
            add([draft]);
            return;
        }
        const canRemoveLast = draft === '' && value.length > 0;
        if (event.key === 'Backspace' && canRemoveLast) removeLast();
    };
    const onBlur = () => {
        if (draft.trim()) add([draft]);
    };
    return { draft, setDraft, onKeyDown, onPaste: pasteTagValues(separators, add), onBlur };
}
