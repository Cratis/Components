// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { createContext, useContext, type ReactNode } from 'react';
import { languageOptions, languageTag, supportedLanguageValue, type LanguageOption, type LanguageOptionInput } from './languageOptions';
import { useArcLocale } from './useArcLocale';

/** The current language, the languages to choose from, and how to change it. */
export interface LanguageState {
    /** The selected supported tag, or `undefined` when nothing supported matches. */
    readonly language: string | undefined;
    /** Supported languages with endonym labels, `lang` and `dir`. */
    readonly options: readonly LanguageOption[];
    /** Requests a switch to a supported tag; unsupported tags are ignored. */
    readonly setLanguage: (tag: string) => void;
}

/**
 * Where language state comes from. This is the seam for a root that owns it: Arc's locale store today
 * (read structurally from `ArcContext.locale`), and an asynchronous `setLanguage` once Arc exposes one.
 */
export interface LanguageSource {
    /** The selected tag as the root reports it. */
    readonly language: string | undefined;
    /** The supported languages. */
    readonly supported: readonly LanguageOptionInput[] | undefined;
    /** Requests a switch; absent when the root cannot change language. */
    readonly setLanguage: ((tag: string) => void) | undefined;
}

/** Controlled language state for use without Arc. */
export interface LanguageProviderProps {
    /** Selected language tag. */
    value: string;
    /** Supported languages; an entry may carry an explicit label. */
    options: readonly LanguageOptionInput[];
    /** Called with the selected supported tag. */
    onChange: (tag: string) => void;
    /** The subtree that reads the language state. */
    children?: ReactNode;
}

const LanguageContext = createContext<LanguageSource | undefined>(undefined);

/** Supplies controlled language state to {@link useLanguage} and `LanguageSelector` without Arc. */
export const LanguageProvider = ({ value, options, onChange, children }: LanguageProviderProps) => (
    <LanguageContext.Provider value={{ language: value, supported: options, setLanguage: onChange }}>
        {children}
    </LanguageContext.Provider>
);

/** Resolves a source: explicit overrides, then the nearest `LanguageProvider`, then Arc's locale. */
export const useLanguageState = (overrides?: {
    value?: string;
    options?: readonly LanguageOptionInput[];
    onChange?: (tag: string) => void;
}): LanguageState | undefined => {
    const provided = useContext(LanguageContext);
    const arc = useArcLocale();
    const selected = overrides?.value ?? provided?.language ?? arc?.locale;
    const supported = overrides?.options ?? provided?.supported ?? arc?.supported;
    const change = overrides?.onChange ?? provided?.setLanguage ?? arc?.setLocale.bind(arc);
    if (!selected || !supported?.length || !change) return undefined;
    const tags = supported.map(languageTag);
    return {
        language: supportedLanguageValue(selected, supported) || undefined,
        options: languageOptions(supported),
        setLanguage: (tag) => { if (tags.includes(tag)) change(tag); },
    };
};

const unavailable: LanguageState = { language: undefined, options: [], setLanguage: () => undefined };

/** Headless language state from the nearest `LanguageProvider`, else Arc's root locale. Empty when neither exists. */
export const useLanguage = (): LanguageState => useLanguageState() ?? unavailable;
