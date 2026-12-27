<!-- Copyright (c) Cratis. All rights reserved. -->
<!-- Licensed under the MIT license. See LICENSE file in the project root for full license information. -->

# `@cratis/components.mui`

Material UI adapter for the nine stable presentation slots in the Cratis Components renderer ABI v1.
The package shares the Components repository release version while the renderer ABI remains
versioned separately. It exports one stable `CratisPresentationUiLibrary` manifest, `muiUiLibrary`. This certifies nine-slot primitive
adaptation, never full-catalog replacement.

> **Versions:** each release of `@cratis/components.mui` is published at the same version as
> `@cratis/components` and declares a peer on exactly that version. Install and upgrade the two
> packages together at the same version.

## Install

```sh
npm install @cratis/components.mui@^4 @cratis/components@^4 \
  @mui/material@^9 @emotion/react@^11 @emotion/styled@^11 react@^19 react-dom@^19
```

Node-based build, test, and server-rendering environments require Node.js 22 or newer.

Select the adapter on the application Components provider:

```tsx
import { CratisComponentsProvider } from '@cratis/components';
import { muiUiLibrary } from '@cratis/components.mui';

export const Application = () => (
    <CratisComponentsProvider value={{ locale: 'en-US' }} library={muiUiLibrary}>
        <main>Application content</main>
    </CratisComponentsProvider>
);
```

Components that execute commands or run queries also need Arc's `<Arc>` provider from
`@cratis/arc.react` around this tree; neither the adapter nor `CratisComponentsProvider` replaces it.

The adapter covers Button, IconButton, TextInput, TextArea, Checkbox, Radio, Switch,
ProgressBar, and Surface. It also implements the stable atomic `common.tooltip` slot with the MUI tooltip,
which is bound to the overlay host it opened in, and the stable atomic `common.numberInput` slot
that styles number fields like text fields. The stable atomic `datatables.paginator` slot is composed from MUI
buttons, and the stable atomic `dialogs.dialog` slot uses the MUI dialog as its modal shell. It deliberately
excludes MUI X and the dropdown and date picker atomic slots, which use the built-in implementations.

## Theme integration

Checkboxes, radios and the text, multi-line and number inputs are visible without application CSS; the
adapter ships no stylesheet. Their colors come from the MUI theme's `text.secondary`, `primary`, `error`
and `action.disabled` palette entries. Restyle them through the theme, `pt`, or the `cratis-mui-*`
classes. CSS added only to make these controls visible can be removed.
A loading `Button` or `IconButton` shows MUI's `CircularProgress` as its `spinner` part.

The manifest provider mounts the MUI `ThemeProvider`. An outer CSS-variable MUI theme is reused.
An outer non-variable theme is converted to an equivalent CSS-variable theme so its palette and
other values remain in force. Without an outer provider, MUI's default theme becomes a sane
CSS-variable-enabled theme. The conversion is memoized and deterministic during server rendering.

Put application customization in an MUI `ThemeProvider` (from `@mui/material/styles`) outside
`CratisComponentsProvider`. In this excerpt, `applicationTheme` is the application's `createTheme` result:

```tsx
<ThemeProvider theme={applicationTheme}>
    <CratisComponentsProvider value={{ locale: 'en-US' }} library={muiUiLibrary}>
        <Application />
    </CratisComponentsProvider>
</ThemeProvider>
```

The renderer provider ABI receives only `children` and non-secret boolean setup attestations; it
cannot receive an Emotion cache. SSR hosts
must create an Emotion cache per request, mount Emotion's `CacheProvider` outside the Components
provider, and extract critical styles from that same request-local cache. Sharing a cache between
requests can leak styles and ordering. RTL additionally requires the host MUI theme direction and
an Emotion cache configured with the RTL Stylis plugin. These are application/host integration
concerns and do not justify a Core ABI change.

## Peer policy

MUI Core is bounded to `>=9 <10`, `@emotion/react` to `>=11.5 <12`,
`@emotion/styled` to `>=11.11 <12`, and React/ReactDOM to React 19. Vendor packages are peers.
The repository's packed-consumer matrix proves both these effective lower boundaries and the
current-highest compatible boundary; exact current versions remain dev dependencies only.

The source manifest declares `@cratis/components >=4 <5`, the Components major whose renderer ABI
and stable presentation profile the adapter implements. The release step replaces that range with
the exact release version, so a published adapter requires the `@cratis/components` release it
shipped with.

See [CONFORMANCE.md](./CONFORMANCE.md) for the bounded evidence and
[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for upstream licenses.
