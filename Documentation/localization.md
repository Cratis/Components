# Localize Cratis Components

Cratis Components ships message packs for English and Norwegian Bokmål. The packs translate the labels and feedback owned by Components, including accessible names. React Aria supplies its own locale data, and application text, data, and server validation messages remain yours to translate.

## Opt in without Arc

Pass `messagePacks="builtin"` to the setup provider. A `locale` on its own still behaves as before: it sets the React Aria locale but does not activate a Components message pack.

```tsx
import { CratisComponentsProvider } from '@cratis/components';

<CratisComponentsProvider messagePacks="builtin" value={{ locale: 'nb-NO' }}>
    <App />
</CratisComponentsProvider>;
```

`nb-NO`, `nb`, and `no` select Bokmål. English is the base pack and the fallback for unsupported languages. The fallback only affects Components messages: it does not replace your UI or formatting locale. Set `value.formatLocale` separately to choose a regional format for dates and numbers without changing the message language.

## Follow Arc's language

Mount `ArcComponentsProvider` inside your existing `Arc` instead of adding a second Components provider. The bridge always enables the packs and follows Arc's UI and formatting locales independently. It forwards `value`, `children`, `toaster`, and `dialogHeaderActions` to the Components provider. Set `value.locale` or `value.formatLocale` to override just that setting.

```tsx
import { createLocale } from '@cratis/arc/localization';
import { Arc } from '@cratis/arc.react';
import { ArcComponentsProvider, LanguageSelector } from '@cratis/components/Localization';

const locale = createLocale({ defaultLocale: 'en-US', supported: ['en-US', 'nb-NO'] });

<Arc locale={locale}>
    <ArcComponentsProvider toaster>
        <LanguageSelector />
        <App />
    </ArcComponentsProvider>
</Arc>;
```

Configure the available languages in Arc. `LanguageSelector` displays those languages by their own names, such as **English** and **norsk bokmål**, with the casing the platform returns and no flags. When multiple supported tags share a language, options add the script and region, such as **English (United Kingdom)**. Each option carries its own `lang` and `dir`, and an explicit `{ tag, label }` option replaces the endonym. Selecting an option asks Arc to switch locale without reloading the page. On Arc versions that do not expose locale state, the bridge uses the standalone defaults and an uncontrolled selector renders nothing. The setup-only `@cratis/components` import does not use Arc.

## Override a message

A control-specific prop takes precedence, followed by `value.messages`, matching legacy `value.locales` overrides, the selected pack, and then English. Overrides merge by individual key. Function-valued messages stay functions, and you can override one without redefining its group.

```tsx
<ArcComponentsProvider
    value={{ messages: { paginator: { page: (number) => `Side ${number}` } } }}
>
    <App />
</ArcComponentsProvider>;
```

See [provider configuration](Common/cratis-components-provider.md#localize-owned-labels) for message groups and control-specific overrides.

## Control the selector yourself

`LanguageSelector` also accepts `value`, `options`, and `onChange`, so you can connect it to application state instead of Arc. The selector prefers an exact supported tag, then the first option with the same base language. It shows no selection when neither matches. The native select uses the localized accessible name when no name is supplied. To name it yourself, use `label`, `pt.root['aria-label']`, `pt.root['aria-labelledby']`, or a visible label associated with `pt.root.id`. Add a class with `className` or pass other attributes through `pt.root` and `pt.option`.

```tsx
import { useState } from 'react';
import { CratisComponentsProvider } from '@cratis/components';
import { LanguageSelector } from '@cratis/components/Localization';

function LocalizedApp() {
    const [locale, setLocale] = useState('en-US');
    return (
        <CratisComponentsProvider messagePacks="builtin" value={{ locale }}>
            <LanguageSelector value={locale} options={['en-US', 'nb-NO']} onChange={setLocale} />
            <App />
        </CratisComponentsProvider>
    );
}
```

## Choose a variant

`LanguageSelector` renders a native `select` by default. Pass `variant="segmented"` for a native radio group, where the arrow keys move between languages and focus stays on the control after a switch.

```tsx
<LanguageSelector variant="segmented" />
```

## Read the language headlessly

`useLanguage()` returns `{ language, options, setLanguage }` for building your own control. It reads the nearest `LanguageProvider`, then Arc's locale. Without either, `options` is empty. `LanguageProvider` is the controlled, Arc-free source.

```tsx
import { LanguageProvider, useLanguage } from '@cratis/components/Localization';

<LanguageProvider value={locale} options={['en', 'nb-NO', { tag: 'fr', label: 'Français' }]} onChange={setLocale}>
    <App />
</LanguageProvider>;
```

## Accessibility checks

Specs and Storybook run axe against both variants, and the target size, focus indicator and selected state use theme tokens. Automated results are not certification: keyboard-only use, screen readers, zoom reflow and right-to-left layouts still need a manual pass.
