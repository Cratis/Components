<!-- Copyright (c) Cratis. All rights reserved. -->
<!-- Licensed under the MIT license. See LICENSE file in the project root for full license information. -->

# Packed renderer adapter boundary matrix

[`renderer-adapter-matrix.json`](./renderer-adapter-matrix.json) is the single checked-in source for
the supported lower and current-highest packed-consumer fixtures. It keeps Material UI, Designsystemet,
PrimeReact 11, and PrimeReact 10 separate and records exact versions for every fixture peer.
Adapter package versions are deliberately absent: the verifier reads package names and versions
from the archives it builds.

Run the matrix's validation self-tests before a packed case:

```sh
yarn test-renderer-adapter-matrix
```

Run one package-manager case locally with:

```sh
yarn verify-renderer-adapters --adapter mui --boundary minimum --manager npm
```

Valid adapters are `mui`, `primereact11`, `primereact10`, and `designsystemet`; boundaries are `minimum` and
`current`; managers are `npm`, `pnpm`, and `yarn-pnp`. Use `all` for any dimension only when the
longer local run is intentional.

Each case validates the entire matrix against the source manifests before building. It then builds
and packs Core and one adapter, validates the packed manifests again, installs only those tarballs
and exact fixture peers in a fresh temporary consumer, imports the adapter's only public manifest,
and checks every resolved renderer upstream version. npm uses strict peer dependency resolution,
pnpm uses `--strict-peer-dependencies`, and Yarn uses Plug'n'Play rather than `node_modules`.

## Narrow strict-peer corrections

The Designsystemet fixtures install `@radix-ui/react-slot` 1.5.1 directly, as an exact fixture pin
for a dependency of `@digdir/designsystemet-react`. Release 1.5.2 depends on `@radix-ui/utils`
0.0.4, whose optional `react-dom` peer makes `npm install --strict-peer-deps` try the latest
ReactDOM and fail with `ERESOLVE` against the fixture's React version. Remove the pin once both
boundaries pass without it under strict peer resolution
([Cratis/Components#687](https://github.com/Cratis/Components/issues/687)).

## Narrow Yarn PnP corrections

The matrix records only confirmed upstream manifest omissions:

- each tested `@primereact/headless` 11 package needs React for its Core/headless dependencies;
- each tested `@primereact/styles` 11 package needs `@primeuix/motion` for its types;
- each tested `@primereact/ui` 11 package uses the aligned `@primereact/core` package and
  `@primeuix/utils` without declaring those direct dependencies; and
- each tested `@primereact/ui` 11 package needs ReactDOM for the aligned `primereact` package.

The verifier derives exact `packageExtensions` selectors and dependency versions from the selected
fixture. These extensions add missing dependency edges only. They do not widen or replace any peer
range. Any new exception must first be reproduced under Yarn PnP and documented here and in the
single matrix source.
