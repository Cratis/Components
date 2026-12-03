// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { messageLanguage } from '../configuration/messageLanguage';

/** Reading direction of a language option. */
export type LanguageDirection = 'ltr' | 'rtl';

/** A supported language as presented to the user. */
export interface LanguageOption {
    /** BCP 47 language tag; the value that is selected. */
    readonly tag: string;
    /** Visible label: the explicit label, or the language's endonym. */
    readonly label: string;
    /** Language of the label, for the `lang` attribute. */
    readonly lang: string;
    /** Direction of the label, for the `dir` attribute. */
    readonly dir: LanguageDirection;
}

/** A supported language tag, optionally with an explicit label that wins over the endonym. */
export type LanguageOptionInput = string | { readonly tag: string; readonly label?: string };

const rightToLeftLanguages = new Set(['ar', 'ckb', 'dv', 'fa', 'he', 'ks', 'ps', 'sd', 'ug', 'ur', 'yi']);
const rightToLeftScripts = new Set(['Adlm', 'Arab', 'Hebr', 'Nkoo', 'Syrc', 'Thaa']);

type LocaleWithTextInfo = Intl.Locale & {
    readonly textInfo?: { readonly direction?: string };
    readonly getTextInfo?: () => { readonly direction?: string };
};

/** Reads the direction from the platform where available, otherwise from a small list of right-to-left languages. */
export const languageDirection = (tag: string): LanguageDirection => {
    try {
        const locale = new Intl.Locale(tag) as LocaleWithTextInfo;
        const direction = (locale.getTextInfo?.() ?? locale.textInfo)?.direction;
        if (direction === 'rtl' || direction === 'ltr') return direction;
        if (locale.script) return rightToLeftScripts.has(locale.script) ? 'rtl' : 'ltr';
        return rightToLeftLanguages.has(locale.language) ? 'rtl' : 'ltr';
    } catch {
        return 'ltr';
    }
};

const displayName = (tag: string, type: 'language' | 'region' | 'script', code: string): string => {
    try {
        return new Intl.DisplayNames(tag, { type }).of(code) ?? code;
    } catch {
        return code;
    }
};

// Casing is kept exactly as Intl.DisplayNames returns it.
const endonym = (tag: string, language: string | undefined, qualify: boolean): string => {
    if (!language) return tag;
    const name = displayName(tag, 'language', language);
    if (!qualify) return name;

    const { region, script } = new Intl.Locale(tag);
    const qualifiers = [
        script && displayName(tag, 'script', script),
        region && displayName(tag, 'region', region),
    ].filter(Boolean);
    return qualifiers.length ? `${name} (${qualifiers.join(', ')})` : `${name} (${tag})`;
};

/** Labels supported tags by their endonyms, qualifying repeated languages by script and region. */
export const languageOptions = (supported: readonly LanguageOptionInput[]): LanguageOption[] => {
    const entries = supported.map((input) => {
        const { tag, label } = typeof input === 'string' ? { tag: input, label: undefined } : input;
        return { tag, label, language: messageLanguage(tag) };
    });
    const counts = new Map<string, number>();
    for (const { language } of entries) {
        if (language) counts.set(language, (counts.get(language) ?? 0) + 1);
    }
    return entries.map(({ tag, label, language }) => ({
        tag,
        label: label ?? endonym(tag, language, !!language && (counts.get(language) ?? 0) > 1),
        lang: tag,
        dir: languageDirection(tag),
    }));
};

/** Reads the tag of a supported language input. */
export const languageTag = (input: LanguageOptionInput): string => (typeof input === 'string' ? input : input.tag);

/** Prefers an exact supported tag, then the first supported tag with the same base language. */
export const supportedLanguageValue = (selected: string, supported: readonly LanguageOptionInput[]): string => {
    const tags = supported.map(languageTag);
    if (tags.includes(selected)) return selected;
    const language = messageLanguage(selected);
    return (language && tags.find((tag) => messageLanguage(tag) === language)) ?? '';
};
