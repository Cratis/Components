// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import {
    useId,
    type HTMLAttributes,
    type InputHTMLAttributes,
    type ReactNode,
} from 'react';
import {
    Tag as AriaTag,
    TagGroup as AriaTagGroup,
    TagList as AriaTagList,
} from 'react-aria-components/TagGroup';
import { Button as AriaButton } from 'react-aria-components/Button';
import { useCratisComponentsConfig } from '../configuration/CratisComponentsContext';
import { useCratisIcon } from '../configuration/useCratisIcon';
import type { ExactPartKeys } from '../types/ExactPartKeys';
import type { PartsOf } from '../types/parts';
import { classNames } from '../ClassNames/classNames';
import { describeComponent } from '../configuration/identity/describeComponent';
import { useComponentPresentation } from '../configuration/identity/useComponentPresentation';
import { useTagOccurrences } from './tagOccurrences';
import { useTagGroupEntry } from './useTagGroupEntry';

/** Attributes a consumer may hand to one {@link TagGroup} part: class, style, title and data attributes. */
export type TagGroupPartAttributes = Pick<
    HTMLAttributes<HTMLElement>,
    'className' | 'style' | 'title'
> & {
    [dataAttribute: `data-${string}`]: string | number | boolean | undefined;
};

/** Stable Cratis-owned parts for styling a {@link TagGroup}. */
export interface TagGroupParts {
    /** The element wrapping the tags and the entry. */
    root?: TagGroupPartAttributes;
    /** The tag list. */
    list?: TagGroupPartAttributes;
    /** One tag. */
    tag?: TagGroupPartAttributes;
    /** A tag's remove button. */
    remove?: TagGroupPartAttributes;
    /** The text entry that adds a value. */
    input?: InputHTMLAttributes<HTMLInputElement>;
}

const tagGroupPartsMatchManifest: ExactPartKeys<TagGroupParts, PartsOf<'TagGroup'>> = true;
void tagGroupPartsMatchManifest;

/** Props for {@link TagGroup}. */
export interface TagGroupProps {
    /** Current values, in display order. */
    value: string[];
    /** Called with the next list whenever a value is added or removed. */
    onChange: (value: string[]) => void;
    /**
     * Whether a text entry is offered for adding values. A group without one is a read-only display
     * of removable tags.
     */
    editable?: boolean;
    /** Placeholder for the text entry. */
    placeholder?: string;
    /**
     * Characters that commit the typed value in addition to Enter. Defaults to a comma. A pasted
     * string is split on the same separators, so pasting a comma-separated list adds each value.
     */
    separators?: string[];
    /** Whether a duplicate of an existing value is accepted. Defaults to `false`. */
    allowDuplicates?: boolean;
    /** Whether the whole control is disabled. */
    disabled?: boolean;
    /** Accessible name for the group. */
    'aria-label'?: string;
    /** Id of the element naming the group. */
    'aria-labelledby'?: string;
    /** Id of the element describing the control — typically a field's error or hint text. */
    'aria-describedby'?: string;
    /** Marks the text entry invalid for assistive technology. */
    invalid?: boolean;
    /** Id forwarded to the text entry so an external `<label htmlFor>` associates with it. */
    id?: string;
    /** Accessible label for a tag's remove button. Receives the tag's value. */
    removeLabel?: (value: string) => string;
    /**
     * Glyph inside a tag's remove button. Names this one tag group and wins over the provider's
     * `icons.remove`; defaults to a multiplication sign when neither is set. The button, its
     * accessible name and its keyboard behaviour are unaffected.
     */
    removeIcon?: ReactNode;
    /** Extra class name for the root element. */
    className?: string;
    /** Cratis-owned per-part attributes. */
    pt?: TagGroupParts;
}

const tagGroupDescriptor = describeComponent<TagGroupProps>('TagGroup', [
    { name: 'editable', label: 'Editable', type: 'boolean', defaultValue: true, description: 'Offer a text entry for adding values.' },
    { name: 'allowDuplicates', label: 'Allow duplicates', type: 'boolean', defaultValue: false },
    { name: 'placeholder', label: 'Placeholder', type: 'string', description: 'Hint shown in the text entry.' },
]);

type TagItem = ReturnType<typeof useTagOccurrences>['items'][number];
type TagRendering = Pick<TagGroupProps, 'removeLabel' | 'pt'> & {
    disabled: boolean;
    resolvedRemoveIcon: ReactNode;
};

function renderTag(item: TagItem, { disabled, removeLabel, resolvedRemoveIcon, pt }: TagRendering) {
    const { tag, remove } = pt ?? {};
    return (
        <AriaTag
            {...tag}
            id={item.id}
            textValue={item.label}
            isDisabled={disabled}
            className={classNames('cratis-tag-group__tag', tag?.className)}
            data-cratis-part='tag'
            data-disabled={disabled || undefined}
        >
            <span className='cratis-tag-group__tag-label'>{item.label}</span>
            {!disabled && (
                <AriaButton
                    {...remove}
                    slot='remove'
                    aria-label={removeLabel?.(item.label)}
                    className={classNames('cratis-tag-group__remove', remove?.className)}
                    data-cratis-part='remove'
                >
                    <span aria-hidden='true'>{resolvedRemoveIcon}</span>
                </AriaButton>
            )}
        </AriaTag>
    );
}

type TagEntryProps = Pick<TagGroupProps, 'placeholder' | 'aria-label' | 'aria-labelledby' | 'aria-describedby'> & {
    id: string;
    disabled: boolean;
    invalid: boolean;
    inputPart: TagGroupParts['input'];
    entry: ReturnType<typeof useTagGroupEntry>;
};

function TagEntry({
    id, disabled, invalid, placeholder, inputPart, entry,
    'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, 'aria-describedby': ariaDescribedBy,
}: TagEntryProps) {
    return (
        <input
            {...inputPart}
            id={id}
            type='text'
            value={entry.draft}
            disabled={disabled}
            placeholder={placeholder}
            aria-label={ariaLabelledBy ? undefined : ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={ariaDescribedBy}
            aria-invalid={invalid || undefined}
            className={classNames('cratis-tag-group__input', inputPart?.className)}
            data-cratis-part='input'
            data-invalid={invalid || undefined}
            onChange={(event) => entry.setDraft(event.currentTarget.value)}
            onKeyDown={entry.onKeyDown}
            onPaste={entry.onPaste}
            onBlur={entry.onBlur}
        />
    );
}

/**
 * A group of removable values with an optional text entry — the control behind a tag or chips field.
 *
 * Every tag is reachable with the arrow keys and removable with Backspace or Delete, which is what
 * the `grid`/`row` semantics React Aria gives a tag group promise; a row of `<span>`s with a close
 * button cannot be operated from the keyboard at all. In the entry, Enter and each configured
 * separator commit the typed value, Backspace on an empty entry removes the last tag, and a pasted
 * string is split on the separators.
 */
export const TagGroup = (incoming: TagGroupProps) => {
    const [props, marker] = useComponentPresentation(tagGroupDescriptor, incoming, incoming.id);
    const {
        value,
        onChange,
        editable = true,
        placeholder,
        separators = [','],
        allowDuplicates = false,
        disabled = false,
        'aria-label': ariaLabel,
        'aria-labelledby': ariaLabelledBy,
        'aria-describedby': ariaDescribedBy,
        invalid = false,
        id,
        removeLabel,
        removeIcon,
        className,
        pt,
    } = props;
    const icon = useCratisIcon();
    const { messages } = useCratisComponentsConfig();
    const resolvedRemoveLabel = removeLabel ?? messages?.controls?.removeItem;
    const resolvedRemoveIcon = icon('remove', '×', removeIcon);
    const generatedId = useId();
    const inputId = id ?? `cratis-tag-group-${generatedId}`;
    const { items, remove } = useTagOccurrences(value, onChange);
    const entry = useTagGroupEntry({ value, onChange, separators, allowDuplicates }, () =>
        remove(new Set([items[items.length - 1].id])));
    const { root, list, input } = pt ?? {};

    return (
        <div
            {...root}
            className={classNames('cratis-tag-group', root?.className, className)}
            data-cratis-part='root'
            {...marker}
            data-disabled={disabled || undefined}
            data-invalid={invalid || undefined}
        >
            <AriaTagGroup
                // React Aria renders a wrapper here. It generates a block box, which would trap the
                // tags in their own formatting context — the root's flex layout, and therefore the
                // gap between tags, would never reach them. It has no part on purpose: it is not a
                // styling surface, it just has to disappear from layout.
                className='cratis-tag-group__group'
                selectionMode='none'
                onRemove={remove}
                aria-label={ariaLabel}
                aria-labelledby={ariaLabelledBy}
            >
                <AriaTagList
                    {...list}
                    items={items}
                    dependencies={[disabled, resolvedRemoveLabel, resolvedRemoveIcon, pt]}
                    className={classNames('cratis-tag-group__list', list?.className)}
                    data-cratis-part='list'
                >
                    {(item) => renderTag(item, { disabled, removeLabel: resolvedRemoveLabel, resolvedRemoveIcon, pt })}
                </AriaTagList>
            </AriaTagGroup>
            {editable && (
                <TagEntry
                    id={inputId}
                    disabled={disabled}
                    invalid={invalid}
                    placeholder={placeholder}
                    aria-label={ariaLabel}
                    aria-labelledby={ariaLabelledBy}
                    aria-describedby={ariaDescribedBy}
                    inputPart={input}
                    entry={entry}
                />
            )}
        </div>
    );
};
