// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type SelectHTMLAttributes } from 'react';
import { classNames } from '../ClassNames/classNames';
import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';
import { supportedLanguageValue } from './languageOptions';
import { useLanguageState } from './useLanguage';

/** Stable attributes for the selector and its native options. */
export interface LanguageSelectorParts {
    /** Attributes for the native select, excluding selection and ownership props. The segmented variant applies only its global attributes (`id`, `style`, `title`, `aria-*`) to the radio group. */
    root?: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children' | 'defaultValue' | 'multiple' | 'onChange' | 'size' | 'value'>;
    /** Shared attributes for each option. The language tag is set from that option's value. The segmented variant applies only `className`, `style` and `title` to each option's label. */
    option?: HTMLAttributes<HTMLOptionElement>;
}

/** Use Arc's active locale and supported languages, or provide controlled state explicitly. */
export interface LanguageSelectorProps {
    /** Selected language tag. Defaults to Arc's locale when available. */
    value?: string;
    /** Available language tags. Defaults to the nearest `LanguageProvider`, then Arc's supported locales. */
    options?: readonly string[];
    /** Explicit labels by language tag; each replaces that language's endonym. */
    labels?: Readonly<Record<string, string>>;
    /** Called with the selected language tag. Defaults to Arc's locale setter when available. */
    onChange?: (tag: string) => void;
    /** Accessible name. An otherwise unlabeled selector uses the configured Components message. */
    label?: string;
    /** `select` (default) is a native select; `segmented` is a native radio group. */
    variant?: 'select' | 'segmented';
    /** Extra class name on the select or radio group. */
    className?: string;
    /** Pass-through attributes for the select and options. */
    pt?: LanguageSelectorParts;
}

const languageSelectorDescriptor = describeComponent<LanguageSelectorProps>('LanguageSelector', [
    { name: 'label', label: 'Accessible name', type: 'string' },
]);

const useSelectName = (
    label: string | undefined,
    root: LanguageSelectorParts['root'],
    translatedLabel: string | undefined,
    native: boolean,
) => {
    const selectRef = useRef<HTMLSelectElement>(null);
    const [hasNativeLabel, setHasNativeLabel] = useState<boolean>();
    useLayoutEffect(() => {
        const labels = selectRef.current?.labels;
        if (labels) setHasNativeLabel(labels.length > 0);
    });
    // Before the DOM is available, let a supplied id be named by a native label.
    // Only a native select can be named by a `label for`; a radiogroup always needs its own name.
    const hasExternalName = root?.['aria-labelledby'] || (native && (hasNativeLabel ?? !!root?.id));
    const fallback = hasExternalName ? undefined : (translatedLabel ?? 'Select language');
    return { selectRef, accessibleName: label ?? root?.['aria-label'] ?? fallback };
};

// The radio group's name is computed separately, so `aria-label` is not forwarded as-is.
const globalAttributes = (root: LanguageSelectorParts['root']) => ({
    id: root?.id,
    style: root?.style,
    title: root?.title,
    ...Object.fromEntries(
        Object.entries(root ?? {}).filter(([name]) => name.startsWith('aria-') && name !== 'aria-label'),
    ),
});

/** A keyboard-operable language selector. Without a provider or Arc locale state it requires controlled props. */
export const LanguageSelector = (props: LanguageSelectorProps) => {
    const [presented, marker] = useComponentPresentation(languageSelectorDescriptor, props, props.pt?.root?.id);
    const { label, className, pt, variant, labels } = presented;
    const root = pt?.root;
    const language = useLanguageState({ ...presented, labels });
    const groupId = useId();
    const { messages } = useCratisComponentsConfig();
    const { selectRef, accessibleName } = useSelectName(
        label,
        root,
        messages?.languageSelector?.label,
        variant !== 'segmented',
    );
    if (!language?.options.length) return null;
    const selected = supportedLanguageValue(language.language ?? '', language.options.map(({ tag }) => tag));

    if (variant === 'segmented') {
        return (
            <div
                {...globalAttributes(root)}
                {...marker}
                role='radiogroup'
                className={classNames('cratis-language-selector', root?.className, className)}
                data-cratis-part='root'
                aria-label={accessibleName}
            >
                {language.options.map(({ tag, label: optionLabel, lang, dir }) => (
                    <label
                        key={tag}
                        className={classNames('cratis-language-selector__option', pt?.option?.className)}
                        style={pt?.option?.style}
                        title={pt?.option?.title}
                        data-cratis-part='option'
                    >
                        <input
                            type='radio'
                            name={groupId}
                            value={tag}
                            checked={tag === selected}
                            className='cratis-language-selector__input'
                            onChange={() => language.setLanguage(tag)}
                        />
                        <bdi className='cratis-language-selector__label' lang={lang} dir={dir}>{optionLabel}</bdi>
                    </label>
                ))}
            </div>
        );
    }

    return (
        <select
            {...root}
            {...marker}
            ref={selectRef}
            className={classNames('cratis-language-selector', root?.className, className)}
            data-cratis-part='root'
            aria-label={accessibleName}
            value={selected}
            onChange={(event) => language.setLanguage(event.currentTarget.value)}
        >
            {!selected && <option value='' hidden disabled />}
            {language.options.map(({ tag, label: optionLabel, lang, dir }) => (
                <option key={tag} {...pt?.option} data-cratis-part='option' value={tag} lang={lang} dir={dir}>
                    {optionLabel}
                </option>
            ))}
        </select>
    );
};
