<!-- Copyright (c) Cratis. All rights reserved. -->
<!-- Licensed under the MIT license. See LICENSE file in the project root for full license information. -->

# Norwegian Bokmål for Cratis Components

The Bokmål pack is available from source while npm publication is being configured. From the Components repository root, run `yarn workspace @cratis/components.locale.nb build`, then copy the generated `index.js` into your app as `components-nb.js`. Use the source for the same Components major and minor version as your app. The module exports flat ICU MessageFormat 1 templates as its default export and a named `manifest` with compatibility and coverage information. Importing it does not change the app's language.

With Arc 25.12 or later, register the templates in the catalog registry and supply the translator for the active language:

```tsx
import { createCatalogRegistry } from '@cratis/arc/localization/catalog';
import { CratisComponentsProvider } from '@cratis/components';

const registry = createCatalogRegistry({
    default: 'en',
    catalog: [{ nb: () => import('./components-nb.js') }],
});
const catalog = await registry.load('nb-NO');

<CratisComponentsProvider value={{ locale: 'nb-NO', catalog }}>
    <App />
</CratisComponentsProvider>;
```

For a language switch, load the translator for the new UI locale and pass it as `value.catalog`. `value.formatLocale` can pin the region used to format dates independently. Missing catalog messages fall back to English, and explicit labels and `value.messages` still take precedence. Legacy automatic Bokmål registration is deprecated.
