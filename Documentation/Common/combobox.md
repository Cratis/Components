---
title: ComboBox
description: Pick one entity by typing to filter, with loading, failure, empty and add-new states, keyboard selection, and stable parts.
---

`ComboBox` is the single-selection, text-searching picker: type to narrow a list of options, move with the arrow keys, pick with Enter. It is for choosing an _entity_ — a customer, a contact, a company — from options that may still be loading, may have failed to load, and may need an "add new" escape hatch.

Use [`Dropdown`](../Dropdown/index.md) for choosing from a known, small set, or several values at once; its `filter` path is a filterable select, not an entity picker.

## Controlled usage

```tsx
import { ComboBox } from '@cratis/components/Common';

const [customerId, setCustomerId] = useState<string | null>(null);

<label htmlFor='customer'>Customer</label>
<ComboBox
    id='customer'
    options={customers.map(customer => ({ key: customer.id, label: customer.name, description: customer.orgNumber }))}
    value={customerId}
    onChange={setCustomerId}
    placeholder='Search customers'
    emptyMessage='No customer matches.'
/>
```

`value` is the selected option's `key` or `null`. Selecting writes the option's label into the input; clearing the text and leaving the field clears the selection. A `value` set from outside shows its label; options that arrive after mount with a key already chosen show its label too, unless the user is typing at that moment.

## Free-text entry

Use `allowFreeText` when users may enter values that aren't in the list. For example:

```tsx
const [skill, setSkill] = useState<string | null>(null);

<ComboBox
    aria-label='Skill'
    allowFreeText
    options={[{ key: 'alchemy', label: 'Alchemy' }, { key: 'mining', label: 'Mining' }]}
    value={skill}
    onChange={setSkill}
/>
```

Typing `Tailoring` and leaving the field or pressing Enter commits the string `'Tailoring'` and leaves it visible. Selecting a highlighted option with Enter still commits its key. Without a highlighted option, an exact, case-sensitive match to an enabled option's label commits that option's key; empty text commits `null`. Escape closes the list and restores the last committed value without committing the draft. Without `allowFreeText`, unlisted text is discarded.

The same `string | null` contract applies in both modes. A `value` matching an option key displays that option's label; otherwise, in free-text mode the `value` itself is displayed. When `name` is provided, the native form submits the committed key or free text, not the draft. If you also control `inputValue`, update it from `onInputChange` and keep it in sync with any external changes to `value`.

## Filtering and searching

| `filter`     | Behavior                                                                  |
| ------------ | ------------------------------------------------------------------------- |
| `contains`   | Default. Options whose label contains the typed text, case-insensitively. |
| `startsWith` | Options whose label starts with the typed text.                           |
| `none`       | `options` shown as given — for a consumer that filters or queries itself. |

Typing is what searches. A list opened by the trigger, by ArrowDown or by focus offers every option, even while a selection's label sits in the input — a selection narrows nothing until the text is edited, so the alternatives to the current choice stay reachable. The first keystroke turns the text into a search again; reopening the list shows everything once more.

`onInputChange` receives the text as it is typed, so a consumer can drive a server-side search and feed the result back through `options` with `filter='none'`. `openOnFocus` opens the list when the input receives focus, so a short roster is visible before anything is typed.

## Not-ready states and the action row

- `loading` with `loadingMessage` shows the message instead of options, as a `status` region marked busy.
- `failure` replaces the options with the given content as an `alert`.
- `emptyMessage` shows when nothing matches.
- `action` renders one row after the options — reachable by arrow keys, chosen with Enter or a click — and calls `onAction(inputValue)` with the typed text. The selection is unchanged.

## Accessibility contract

The input carries `role="combobox"` with `aria-expanded`, `aria-controls` and `aria-activedescendant`; the list is a `listbox` of `option`s; a disabled option is `aria-disabled`. ArrowDown/ArrowUp move, Home/End jump, Enter selects, Escape closes, typing filters. Name the control through a visible `<label htmlFor={id}>`, `aria-label` or `aria-labelledby`; `description` and `errorMessage` render under the control and join `aria-describedby`; `errorMessage` also becomes `aria-errormessage` while `invalid`.

## Props

| Prop                                             | Type                                      | Default       | Behavior                                                         |
| ------------------------------------------------ | ----------------------------------------- | ------------- | ---------------------------------------------------------------- |
| `options`                                        | `ComboBoxOption[]`                        | Required      | `key`, `label`, optional `description` and `disabled`.           |
| `value` / `onChange`                             | `string \| null`, `(value) => void`       | Required      | Controlled option key, or committed text with `allowFreeText`.   |
| `allowFreeText`                                  | `boolean`                                 | `false`       | Commits typed text on blur or Enter.                            |
| `inputValue` / `onInputChange`                   | `string`, `(text) => void`                | Internal      | Controlled or observed input text.                               |
| `filter`                                         | `'contains' \| 'startsWith' \| 'none'`    | `contains`    | How typed text narrows `options`.                                |
| `openOnFocus`                                    | `boolean`                                 | `false`       | Opens the list on focus.                                         |
| `loading` / `loadingMessage`                     | `boolean`, `ReactNode`                    | `false`       | Busy state instead of options.                                   |
| `failure`                                        | `ReactNode`                               | —             | Alert content replacing the options.                             |
| `emptyMessage`                                   | `ReactNode`                               | —             | Shown when nothing matches.                                      |
| `action`                                         | `{ label: string, onAction(inputValue) }` | —             | Footer row after the options; the label is its accessible name.  |
| `optionLayout`                                   | `'inline' \| 'stacked'`                   | `inline`      | Description beside or under the label.                           |
| `placeholder`                                    | `string`                                  | —             | Empty edit hint.                                                 |
| `disabled` / `readOnly` / `invalid` / `required` | `boolean`                                 | `false`       | Semantic and visual state.                                       |
| `id` / `name`                                    | `string`                                  | Generated / — | Label association and native form field name for the committed value. |
| `description` / `errorMessage`                   | `ReactNode`                               | —             | Associated help and invalid-state content.                       |
| `pt`                                             | `ComboBoxParts`                           | —             | Part classes, styles, titles and data attributes.                |

## Stable parts and tokens

| Typed `pt` key / DOM part                      | Meaning                             | Canonical states                             |
| ---------------------------------------------- | ----------------------------------- | -------------------------------------------- |
| `root`                                         | Complete control                    | `disabled`, `invalid`, `readonly`, `loading` |
| `input`                                        | The `combobox` input                | `disabled`, `invalid`, `readonly`, `open`    |
| `trigger`                                      | The open button                     | `disabled`, `open`                           |
| `popover` / `listbox`                          | Portaled list                       | `open` / none                                |
| `option` / `optionLabel` / `optionDescription` | One option and its texts            | `disabled`, `selected` / none / none         |
| `loading` / `empty` / `failure`                | The three not-ready messages        | none                                         |
| `action`                                       | The footer row                      | none                                         |
| `description` / `error`                        | Supporting text, validation message | none / `invalid`                             |

The component uses the shared control, surface, overlay, text, highlight, focus and disabled tokens and introduces none of its own. Use parts and tokens rather than internal element order or implementation-library selectors.
