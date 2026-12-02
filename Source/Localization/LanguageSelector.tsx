// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useLayoutEffect, useRef, useState, type HTMLAttributes, type SelectHTMLAttributes } from 'react';
import { classNames } from '../ClassNames/classNames';
import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';
import { languageOptions, supportedLanguageValue } from './languageOptions';
import { useArcLocale } from './useArcLocale';

/** Stable attributes for the selector and its native options. */
export interface LanguageSelectorParts {
    /** Attributes for the native select, excluding selection and ownership props. */
    root?: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children' | 'defaultValue' | 'multiple' | 'onChange' | 'size' | 'value'>;
    /** Shared attributes for each option. The language tag is set from that option's value. */
    option?: HTMLAttributes<HTMLOptionElement>;
}

/** Use Arc's active locale and supported languages, or provide controlled state explicitly. */
export interface LanguageSelectorProps {
    /** Selected language tag. Defaults to Arc's locale when available. */
    value?: string;
    /** Available language tags. Defaults to Arc's supported locales when available. */
    options?: readonly string[];
    /** Called with the selected language tag. Defaults to Arc's locale setter when available. */
    onChange?: (tag: string) => void;
    /** Accessible name. An otherwise unlabeled selector uses the configured Components message. */
    label?: string;
    /** Extra class name on the select. */
    className?: string;
    /** Pass-through attributes for the select and options. */
    pt?: LanguageSelectorParts;
}

const languageSelectorDescriptor = describeComponent<LanguageSelectorProps>('LanguageSelector', [
    { name: 'label', label: 'Accessible name', type: 'string' },
]);

const useLanguageSelection = ({ value, options, onChange }: LanguageSelectorProps) => {
    const arc = useArcLocale();
    const selected = value ?? arc?.locale;
    if (!selected) return undefined;
    const supported = options ?? arc?.supported;
    if (!supported?.length) return undefined;
    const select = onChange ?? arc?.setLocale.bind(arc);
    if (!select) return undefined;
    return {
        selected: supportedLanguageValue(selected, supported),
        options: languageOptions(supported),
        select: (tag: string) => { if (supported.includes(tag)) select(tag); },
    };
};

const useSelectName = (label: string | undefined, root: LanguageSelectorParts['root'], translatedLabel: string | undefined) => {
    const selectRef = useRef<HTMLSelectElement>(null);
    const [hasNativeLabel, setHasNativeLabel] = useState<boolean>();
    useLayoutEffect(() => {
        const labels = selectRef.current?.labels;
        if (labels) setHasNativeLabel(labels.length > 0);
    });
    // Before the DOM is available, let a supplied id be named by a native label.
    const hasExternalName = root?.['aria-labelledby'] || (hasNativeLabel ?? !!root?.id);
    const fallback = hasExternalName ? undefined : (translatedLabel ?? 'Select language');
    return { selectRef, accessibleName: label ?? root?.['aria-label'] ?? fallback };
};

/** A keyboard-operable language selector. Without Arc locale state it requires controlled props. */
export const LanguageSelector = (props: LanguageSelectorProps) => {
    const [presented, marker] = useComponentPresentation(languageSelectorDescriptor, props, props.pt?.root?.id);
    const { label, className, pt } = presented;
    const root = pt?.root;
    const selection = useLanguageSelection(presented);
    const { messages } = useCratisComponentsConfig();
    const { selectRef, accessibleName } = useSelectName(label, root, messages?.languageSelector?.label);
    if (!selection) return null;

    return (
        <select
            {...root}
            {...marker}
            ref={selectRef}
            className={classNames(root?.className, className)}
            data-cratis-part='root'
            aria-label={accessibleName}
            value={selection.selected}
            onChange={(event) => selection.select(event.currentTarget.value)}
        >
            {!selection.selected && <option value='' hidden disabled />}
            {selection.options.map(({ tag, label: optionLabel }) => (
                <option key={tag} {...pt?.option} data-cratis-part='option' value={tag} lang={tag}>
                    {optionLabel}
                </option>
            ))}
        </select>
    );
};
