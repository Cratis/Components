// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { messageLanguage } from '../configuration/messageLanguage';

const capitalize = (name: string, tag: string): string => {
    const [first] = name;
    return first ? first.toLocaleUpperCase(tag) + name.slice(first.length) : name;
};

const endonym = (tag: string, language: string | undefined, includeRegion: boolean): string => {
    if (!language) return tag;
    const name = language === 'en' ? 'English' : language === 'nb' ? 'Norsk bokmål'
        : new Intl.DisplayNames(tag, { type: 'language' }).of(language) ?? tag;
    const label = capitalize(name, tag);
    if (!includeRegion) return label;

    const { region } = new Intl.Locale(tag);
    if (!region) return label;
    const regionName = new Intl.DisplayNames(tag, { type: 'region' }).of(region) ?? region;
    return `${label} (${regionName})`;
};

/** Labels supported tags by their endonyms, adding regions for repeated languages. */
export const languageOptions = (supported: readonly string[]) => {
    const counts = new Map<string, number>();
    const options = supported.map((tag) => ({ tag, language: messageLanguage(tag) }));
    for (const { language } of options) {
        if (language) counts.set(language, (counts.get(language) ?? 0) + 1);
    }
    return options.map(({ tag, language }) => ({
        tag,
        label: endonym(tag, language, !!language && (counts.get(language) ?? 0) > 1),
    }));
};

/** Prefers an exact supported tag, then the first supported tag with the same base language. */
export const supportedLanguageValue = (selected: string, supported: readonly string[]): string => {
    if (supported.includes(selected)) return selected;
    const language = messageLanguage(selected);
    return (language && supported.find((tag) => messageLanguage(tag) === language)) ?? '';
};
