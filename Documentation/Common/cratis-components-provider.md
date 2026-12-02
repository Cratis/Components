---
title: CratisComponentsProvider
description: Configure Cratis Components locale, labels, icons, router links, and toast notifications, and select a renderer within its supported scope.
---

`CratisComponentsProvider` is the application root for Components-owned locale/messages and optional renderer selection. Its `value` remains renderer-independent and it does not configure an application's direct third-party component usage; a selected adapter may mount its own provider boundary. Styling remains owned by CSS or by the explicitly selected adapter.

## Basic setup

```tsx
import { CratisComponentsProvider } from '@cratis/components';

export const App = () => (
    <CratisComponentsProvider value={{ locale: 'en-US' }} toaster>
        <Application />
    </CratisComponentsProvider>
);
```

`value` and `toaster` are optional; `children` is the only required prop. With no `value`, the provider uses `en-US` and the English labels in `cratisDefaults`. An invalid `locale` string also falls back to `en-US`.

The package root exports only the provider and its configuration helpers. Import every component from its subpath, such as `@cratis/components/Common` or `@cratis/components/Toolbar`.

## Connect a client-side router

Configure `value.router` once so Components links, including `Breadcrumbs`, use your application's
router. The public `CratisComponentsRouter` contract needs only `navigate`; optional `useHref`
resolves the rendered link destination, for example when a router has a basename.

With React Router, mount the Components provider inside your router:

```tsx
import { CratisComponentsProvider } from '@cratis/components';
import { Breadcrumbs } from '@cratis/components/Common';
import { BrowserRouter, useHref, useNavigate } from 'react-router';

const RoutedContent = () => {
    const navigate = useNavigate();
    return (
        <CratisComponentsProvider value={{ router: { navigate, useHref } }}>
            <Breadcrumbs items={[
                { label: 'Projects', href: '/projects' },
                { label: 'Example Project' },
            ]} />
        </CratisComponentsProvider>
    );
};

export const RoutedApp = () => (
    <BrowserRouter>
        <RoutedContent />
    </BrowserRouter>
);
```

An ordinary same-origin link activation calls `navigate` with the original destination rather than
reloading the page. `useHref` changes the anchor's rendered `href`, not the destination passed to
`navigate`. Modified clicks (Ctrl, Meta, Shift, Alt), middle clicks, and external links retain native
browser handling. Links keep real destinations for copying and opening in another tab.

Without `router`, links retain native navigation or an inherited routing provider. No router package
is required by Components. Existing `BreadcrumbItem.onNavigate` callbacks still run on press; prefer
plain `href` items with provider routing. Manually navigating in both places can navigate twice.

## Use it with Arc

`CratisComponentsProvider` does not replace Arc's provider. Command and query components, such as `CommandDialog`, `DataPage` and `ChatSidebarForObservableQueries`, get their origin, API base path, microservice, and shared query cache from `<Arc>` in `@cratis/arc.react`. Render `<Arc>` around the Components provider:

```tsx
import { Arc } from '@cratis/arc.react';
import { CratisComponentsProvider } from '@cratis/components';

export const App = () => (
    <Arc>
        <CratisComponentsProvider value={{ locale: 'en-US' }} toaster>
            <Application />
        </CratisComponentsProvider>
    </Arc>
);
```

Pass Arc's own props, such as `microservice` or `apiBasePath`, to `<Arc>`. The standalone Components provider reads no Arc configuration. Use the [Arc localization bridge](../localization.md#follow-arcs-language) if you want Components to follow Arc’s language. An application that uses no Arc-bound components can leave `<Arc>` out.

## Stable configuration

The provider memoizes its resolved configuration by the `value` object identity. For an application root that re-renders frequently, keep a configured object stable rather than constructing a large message catalog inline on every render:

```tsx
const componentsConfig = {
    locale: 'en-US',
    messages: productMessages,
};

<CratisComponentsProvider value={componentsConfig} toaster>
    <Application />
</CratisComponentsProvider>;
```

A small inline object as in the basic example is inexpensive; the stable form matters when the value contains a larger product-owned message catalog.

## Configuration

| Member                   | Purpose                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `locale`                 | BCP 47 UI locale used for React Aria messages, keyboard behavior, and default formatting. |
| `formatLocale`           | Optional BCP 47 region for DatePickerInput, NumberInput, and [formatting helpers](formatting.md). Defaults to `locale`. |
| `messages.paginator`     | Components-owned paginator labels, including the optional `range(start, end, total)` builder for the visible range text.       |
| `messages.datePicker`    | Components-owned date-picker action/navigation labels, plus the segmented input's fallback accessible name (`label`).           |
| `messages.dropdown`      | `Dropdown`'s show-options and clear-selection labels.                                                                           |
| `messages.dialog`        | Action/dismissal labels (`ok`, `cancel`, `yes`, `no`, `close`, `refused`) shared by `Dialog`, `CommandDialog`, and `StepperCommandDialog`. |
| `messages.stepper`       | Navigation labels (`next`, `previous`, `submit`) shared by `CommandStepper` and `StepperCommandDialog`.                         |
| `messages.notifications` | `Toaster`'s dismiss-action and region-landmark labels.                                                                          |
| `messages.dataTable`     | `DataTableCore`'s search, selection, and loading (`loading`), failed (`failed`), and access-denied (`unauthorized`) messages, and the empty result of an active search (`filteredEmpty` for the loaded page, `filteredEmptyServer` in server mode).   |
| `messages.filter`        | `FilterPanel` dialog and PivotViewer filter button name (`label`), and panel/group/standalone `CheckboxListFilter` search name (`searchAriaLabel`). |
| `messages.columnFilter`  | The built-in column filter popup's clear/apply/boolean/match-mode labels.                                                       |
| `messages.command`       | Refused-submit announcement, GUID field errors, and password visibility button names. |
| `messages.controls`      | Remove button names for chips and tag groups. |
| `messages.languageSelector` | The language selector’s accessible name. |
| `messages.toolbar`       | `Toolbar`'s accessible-name fallback (`label`, default `Tools`) and the drawer folder's close button (`closeDrawer`, default `Close`).  |
| `icons`                  | Components-owned icon vocabulary replacing the built-in glyphs the library draws. See [Register an icon set](#register-an-icon-set). |
| `locales`                | Temporary Components 3 compatibility map; migrate to `messages`.                                                                |

Unknown Components 3 renderer options are intentionally a type error. Remove `license`, `theme`, `defaults`, global `pt`, `ptOptions`, `ripple`, `unstyled`, and renderer z-index settings rather than compiling a provider whose visual configuration does nothing. Configure any remaining direct Prime provider independently.

## Renderer selection

The certified MUI, PrimeReact 11, and PrimeReact 10 manifests implement the stable nine-slot
`stable-presentation/v1` profile. That stable profile adapts only Button, IconButton, TextInput,
TextArea, Checkbox, Radio, Switch, ProgressBar, and Surface. It never means full-catalog
replacement.

Pass one stable presentation manifest to `library`. The broader fifteen-slot renderer system,
ordered manifest composition, scopes/islands, atomic slots, lazy loading, and public adapter
discovery are outside that profile's compatibility promise. Some `unstable_` contracts are
available to repository and adapter authors.

The provider exposes:

| Prop                 | Purpose                                                                                                         |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| `library`            | One stable presentation manifest. Ordered arrays use last-wins composition outside that profile. Omit for built-in. |
| `libraryMode`        | Profile-promise validation: `strict` rejects invalid promises; `degrade` reports after mount.                    |
| `rendererFallback`   | `core` keeps the built-in slot fallback; `throw` rejects an undeclared slot instead of expanding adapter scope. |
| `overlayEnvironment` | Stable, post-commit portal-container lookup through `CratisOverlayEnvironment`.                                 |
| `rendererSetup`      | Stable adapter-declared boolean attestations. Never put credentials, keys, or caches here.                      |

Adapter packages declaration-merge their own keys into `CratisRendererSetupExtensions`, so
importing an adapter gives typed setup without adding vendor fields to Core. The provider copies and
freezes boolean entries, discards non-boolean runtime values, inherits the map through nested
providers unless a nested map replaces it wholesale, and forwards it to the selected library
provider.

A key-gated renderer still receives its key through the application's own outer vendor provider.
For example, the PrimeReact 11 adapter receives only a boolean assertion that the application
completed that setup; Components never receives the key itself. See the adapter package README for
the exact provider and build-environment wiring, and the [renderer licensing policy](../renderers/licensing.md)
for the cross-adapter ownership rule.

## Localize owned labels

Every message group follows the same precedence: a named component prop (or its own `labels`/`filterLabels` override) → configured provider message → matching legacy locale override → selected pack → English. The built-in packs are opt-in with `messagePacks="builtin"`, or always active with `ArcComponentsProvider`. See [localization](../localization.md) for setup and the language selector. Per-instance overrides keep working. For filter search names, the effective placeholder comes between the provider message and `'Search'`, preserving the placeholder fallback when no provider search name is set. `PivotViewer` supplies its own panel search name from `labels.search` (default `Search…`), so `messages.filter.searchAriaLabel` does not name that search. Its group searches use `labels.searchGroup` or `Search ${groupLabel}` rather than assigning one provider string to every group.

### Filter accessible-name defaults

| Message key | Default | Used when |
| --- | --- | --- |
| `messages.filter.label` | `Filters` | No explicit panel `aria-label` (or PivotViewer `labels.filters`) is passed; it also names PivotViewer's filter button. |
| `messages.filter.searchAriaLabel` | Unset; effective placeholder, then `Search` | No explicit panel, group, or standalone `CheckboxListFilter` `searchAriaLabel` is passed. `PivotViewer` supplies its own panel and group names. |
| `messages.filter.searchPlaceholder` | `Search…` | The panel or option list does not supply a search placeholder. |

Use `messages.filter.searchPlaceholder` to set the default visible placeholder. A partial `filter` group leaves unrelated keys at their defaults. As in sibling groups, an empty string is a supplied value: `label: ''` leaves the dialog name empty; `searchAriaLabel: ''` (or an explicit empty search name) falls through the search input's existing nonempty-name guard to `messages.filter.searchFallback` or `'Search'`, not to its placeholder.

English, spelled out explicitly (this is also what every group defaults to with no provider at all):

```tsx
<CratisComponentsProvider
    value={{
        locale: 'en-US',
        messages: {
            paginator: {
                navigation: 'Pagination',
                first: 'First page',
                previous: 'Previous page',
                next: 'Next page',
                last: 'Last page',
            },
            datePicker: {
                today: 'Today',
                clear: 'Clear',
                openCalendar: 'Open calendar',
                previousMonth: 'Previous month',
                nextMonth: 'Next month',
                label: 'Date',
            },
            dropdown: {
                showOptions: 'Show options',
                clearSelection: 'Clear selection',
            },
            dialog: {
                ok: 'Ok',
                cancel: 'Cancel',
                yes: 'Yes',
                no: 'No',
                close: 'Close',
            },
            stepper: {
                next: 'Next',
                previous: 'Previous',
                submit: 'Submit',
            },
            notifications: {
                dismiss: 'Dismiss',
                region: 'Notifications',
            },
            dataTable: {
                selectRow: 'Select row',
                selectAllRows: 'Select all rows',
                search: 'Search…',
                searchAriaLabel: 'Search table',
                loading: 'Loading…',
                failed: 'Could not load data.',
                unauthorized: 'You are not authorized to view this data.',
                filteredEmpty: 'No rows on this page match the search.',
                filteredEmptyServer: 'No rows match the search.',
            },
            filter: {
                label: 'Filters',
                // searchAriaLabel is omitted by default so placeholders name searches.
            },
            columnFilter: {
                matchModeAriaLabel: 'Match mode',
                clear: 'Clear',
                apply: 'Apply',
                true: 'True',
                false: 'False',
                filterTriggerAriaLabel: (field) => `Filter by ${field}`,
                valueAriaLabel: (field) => `Filter value for ${field}`,
            },
            toolbar: {
                label: 'Tools',
                closeDrawer: 'Close',
            },
        },
    }}
>
    <Application />
</CratisComponentsProvider>
```

The same shape in Norwegian Bokmål:

```tsx
<CratisComponentsProvider
    value={{
        locale: 'nb-NO',
        messages: {
            paginator: {
                navigation: 'Sidenavigasjon',
                first: 'Første side',
                previous: 'Forrige side',
                next: 'Neste side',
                last: 'Siste side',
            },
            datePicker: {
                today: 'I dag',
                clear: 'Tøm',
                openCalendar: 'Åpne kalender',
                previousMonth: 'Forrige måned',
                nextMonth: 'Neste måned',
                label: 'Dato',
            },
            dropdown: {
                showOptions: 'Vis alternativer',
                clearSelection: 'Fjern valg',
            },
            dialog: {
                ok: 'Ok',
                cancel: 'Avbryt',
                yes: 'Ja',
                no: 'Nei',
                close: 'Lukk',
            },
            stepper: {
                next: 'Neste',
                previous: 'Forrige',
                submit: 'Send inn',
            },
            notifications: {
                dismiss: 'Lukk',
                region: 'Varsler',
            },
            dataTable: {
                selectRow: 'Velg rad',
                selectAllRows: 'Velg alle rader',
                search: 'Søk…',
                searchAriaLabel: 'Søk i tabellen',
                loading: 'Laster…',
                failed: 'Kunne ikke laste data.',
                unauthorized: 'Du har ikke tilgang til disse dataene.',
                filteredEmpty: 'Ingen rader på denne siden samsvarer med søket.',
                filteredEmptyServer: 'Ingen rader samsvarer med søket.',
            },
            filter: {
                label: 'Filtre',
                searchAriaLabel: 'Søk i filtre',
            },
            columnFilter: {
                matchModeAriaLabel: 'Sammenligningsmodus',
                clear: 'Tøm',
                apply: 'Bruk',
                true: 'Sann',
                false: 'Usann',
                filterTriggerAriaLabel: (field) => `Filtrer på ${field}`,
                valueAriaLabel: (field) => `Filterverdi for ${field}`,
            },
            toolbar: {
                label: 'Verktøy',
                closeDrawer: 'Lukk',
            },
        },
    }}
>
    <Application />
</CratisComponentsProvider>
```

React Aria supplies locale data for its interaction patterns — calendar month/weekday names, number formatting, and similar platform locale data. Components asks you only for the product labels it owns; do not copy React Aria's own locale strings into `messages`.

## Register an icon set

Components draws its own glyphs — a `×` to dismiss, a `⌄` to expand, `▲`/`▼` for sort direction.
A product with its own iconography registers `icons` once at the root and every component that draws
that concept follows, without passing a prop at each call site:

```tsx
import { CratisComponentsProvider } from '@cratis/components';
import { CloseIcon, ChevronDownIcon } from './icons'; // your product's icon components

const componentsConfig = {
    locale: 'en-US',
    icons: {
        close: <CloseIcon />,
        remove: <CloseIcon />,
        expand: <ChevronDownIcon />,
    },
};

<CratisComponentsProvider value={componentsConfig}>
    <Application />
</CratisComponentsProvider>;
```

The map is partial by design: an unregistered name keeps its built-in glyph, so the example above
re-icons dismissal, removal and expansion and leaves sorting and pagination alone.
Registering nothing at all renders exactly what Components has always rendered — the built-in glyph
lives at its call site and is deliberately *not* part of `cratisDefaults`.

### The vocabulary

| Name            | Draws                          | Default | Used by                                                                                                          |
| --------------- | ------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------- |
| `close`         | Dismiss this surface           | `×`     | `Dialog` header close, `Toaster` toast dismiss, `ChatSidebar`, the `Chat` panel, PivotViewer's detail panel        |
| `remove`        | Remove this value              | `×`     | `TagGroup` tag remove, `Chip` remove control, `CommandForm`'s chips field                                          |
| `expand`        | Open a closed surface          | `⌄` (`▾` in `ComboBox`) | `Dropdown` trigger (all three render branches), `ComboBox` trigger                            |
| `sortAscending` | Ascending sort indicator       | `▲`     | `DataTableCore` sortable column header                                                                            |
| `sortDescending`| Descending sort indicator      | `▼`     | `DataTableCore` sortable column header                                                                            |
| `previous`      | Step backwards                 | `‹`     | `TablePaginator` previous page, `DatePickerInput` previous month                                                   |
| `next`          | Step forwards                  | `›`     | `TablePaginator` next page, `DatePickerInput` next month                                                           |
| `clear`         | Clear the current value        | `×`     | `Dropdown` clear-selection (all four render branches), the `Filter` subpath's `FilterPanel` clear (also used by PivotViewer) |

Every name is a concept more than one component draws. Names are public contract and hard to
withdraw, so the vocabulary starts here and grows as products ask for a concept by name rather than
covering every glyph in the library at once. Icons a call site supplies — `Button`'s `icon`,
`Toolbar` items, `Message`'s and a toast's own `icon` — are yours already and are not part of it.

### Precedence

Icons resolve per site as **per-component prop → provider icon → built-in glyph**, the same order
`messages` uses for strings. A prop such as `Dialog.closeIcon` or `TagGroup.removeIcon` names one
call site — "this one dialog", "this one tag group" — so it keeps winning; the provider speaks for
the product and replaces the built-in default everywhere else. Both props keep working unchanged.

```tsx
import { Dialog } from '@cratis/components/Dialogs';

<CratisComponentsProvider value={{ icons: { close: <CloseIcon /> } }}>
    {/* draws <CloseIcon /> */}
    <Dialog title='Product-wide'>
        <p>Uses the registered close icon.</p>
    </Dialog>
    {/* draws <Back /> */}
    <Dialog title='This one' closeIcon={<Back />}>
        <p>Uses its own close icon.</p>
    </Dialog>
</CratisComponentsProvider>
```

A name registered as `null` draws no glyph while the button, its stable part and its accessible name
stay — the same meaning `closeIcon={null}` already has. Icons never touch an element's part,
className, `aria-label` or keyboard behavior; only the mark inside changes.

`icons` merges by name. Like `messages`, a partial map leaves everything it omits alone; unlike
`messages`, an icon value is an opaque node and is carried over by identity rather than deep-merged
into, so registering a React element hands that exact element to the component.

### Reading an icon in your own component

`useCratisIcon()` returns the same resolver Components uses internally, for a product component that
wants to follow the registered vocabulary:

```tsx
import type { ReactNode } from 'react';
import { useCratisIcon } from '@cratis/components';

interface RemoveButtonProps {
    icon?: ReactNode;
    onRemove: () => void;
}

export const RemoveButton = ({ icon, onRemove }: RemoveButtonProps) => {
    const resolveIcon = useCratisIcon();
    return (
        <button type='button' aria-label='Remove' onClick={onRemove}>
            <span aria-hidden='true'>{resolveIcon('remove', '×', icon)}</span>
        </button>
    );
};
```


The vocabulary replaces a **glyph**, never an element that publishes a part. `ProgressSpinner` is the
example that draws the line: its ring looks like an icon, but it is an `svg` carrying the `svg`,
`track` and `range` parts, and a registered icon that replaced it would silently delete three parts a
product may already be styling. Sites like that keep their own markup, and a product restyles them
through the parts they publish.

`expand` has two built-in glyphs today — `⌄` on a `Dropdown` trigger and `▾` on a `ComboBox`
trigger. Registering `expand` makes both consistent; registering nothing leaves each as it is, so no
existing rendering changes.

## Register dialog header actions

`dialogHeaderActions` adds the same action to the header of every `Dialog`, `CommandDialog` and `StepperCommandDialog`. It is a function that receives a `DialogHeaderContext` (`dialogId`, `title`, `isCommandDialog` and an optional `sliceLocation`) and returns a node, or `null` to hide itself for that dialog. See [Header actions](../Dialogs/dialog.md#header-actions).

```tsx
<CratisComponentsProvider dialogHeaderActions={(dialog) => <HelpButton topic={dialog.title} />}>
    <App />
</CratisComponentsProvider>
```

## Mount the toaster

Pass `toaster` to mount the app-wide notification region:

```tsx
<CratisComponentsProvider
    value={{ locale: 'en-US' }}
    toaster={{ position: 'top-right', dismissAriaLabel: 'Dismiss notification' }}
>
    <Application />
</CratisComponentsProvider>
```

`toaster={true}` mounts the toaster with its defaults; an object is passed to it as `ToasterProps` (`position`, `limit`, `timeout`, `dismissAriaLabel`, `regionAriaLabel`, `pt`). You may instead mount `<Toaster />` from `@cratis/components/Notifications` yourself when its placement belongs elsewhere in the application tree. Mount only one of the two: every toaster renders the same global toast queue, so two toasters show each toast twice.

## Choose an overlay container

The stable `overlayEnvironment` contract lets an application choose where Components-owned portals
mount without consulting browser globals during import or server rendering:

```tsx
import {
    CratisComponentsProvider,
    type CratisComponentsProviderProps,
} from '@cratis/components';

const overlayEnvironment: NonNullable<
    CratisComponentsProviderProps['overlayEnvironment']
> = {
    getContainer: () =>
        typeof document === 'undefined'
            ? null
            : document.getElementById('application-overlays'),
};

export const App = () => (
    <CratisComponentsProvider
        value={{ locale: 'en-US' }}
        overlayEnvironment={overlayEnvironment}
    >
        <Application />
        <div id='application-overlays' />
    </CratisComponentsProvider>
);
```

Returning `null` defers the overlay; Components does not silently retarget it to `document.body`. The non-modal `ChatSidebar` and `FilterPanel` also use this container, or `document.body` when no environment is configured, and portal only after mount. An open `FilterPanel` inside a Cratis modal `Dialog` mounts within that modal instead when the configured container is outside it, preserving focus and accessibility; a container inside the modal is used as configured.
Direct vendor overlays keep their own portal and z-index configuration. Verify layer order and focus
behavior in the real application shell when both systems can open together.

## Styling

Import `tokens` and `styles`, then choose the baseline `theme` or your own token values. The provider has no styling responsibility.

```ts
import '@cratis/components/tokens';
import '@cratis/components/styles';
import '@cratis/components/theme';
```

For custom products, see [Cratis tokens](../Styling/cratis-tokens.md) and [Stable component parts](../Styling/pass-through.md).

## Related exports

| Export                          | Purpose                                              |
| ------------------------------- | ---------------------------------------------------- |
| `CratisComponentsConfig`        | Renderer-independent provider configuration.         |
| `CratisComponentsMessages`      | Components-owned message groups.                     |
| `CratisComponentsIcons`         | Components-owned icon vocabulary.                    |
| `useCratisIcon()`               | Resolver for one icon site: prop, then provider, then built-in glyph. |
| `CratisIconResolver`            | Type of the resolver `useCratisIcon()` returns.      |
| `cratisDefaults`                | Default locale and English labels.                   |
| `mergeCratisComponentsConfig()` | Pure configuration merge helper.                     |
| `useCratisComponentsConfig()`   | Reads the resolved configuration inside a component. |
