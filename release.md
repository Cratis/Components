# Release policy

Components follows the standard Cratis label-driven release flow. A pull request merged to `main`
with exactly one `patch`, `minor`, or `major` label triggers `.github/workflows/publish.yml`. A
`no-release` label explicitly suppresses publication for maintenance changes.

## Published packages

One release publishes these eight public packages at the same version:

1. `@cratis/components`
2. `@cratis/eslint-plugin-components`
3. `@cratis/components.migrator`
4. `@cratis/components.conformance`
5. `@cratis/components.mui`
6. `@cratis/components.primereact`
7. `@cratis/components.primereact10`
8. `@cratis/components.designsystemet`

The Plain DOM conformance fixture and composed Storybook are private verification surfaces and are
never published. Renderer ABI/profile versions are protocol identifiers, not independent package
versions.

## Automatic releases

The publish workflow runs on pushes to `main`. `cratis/release-action` resolves the merged pull
request and its semantic-version label, creates the release version and notes, and tells the npm
jobs whether publication is required. The pack job:

1. checks out the exact merged commit;
2. installs the committed lockfile with `yarn install --immutable`;
3. builds all public workspaces;
4. updates all eight public workspace versions and local workspace dependencies to the release version;
5. regenerates all three compatibility manifest copies from those bumped versions and verifies they
   match before packing anything; and
6. packs the workspaces and uploads the tarballs and their ordered integrity manifest as one
   immutable workflow artifact.

The publish job downloads that exact artifact and validates every tarball. It publishes missing
versions publicly with npm provenance and skips an existing version only when the registry reports
matching integrity. An integrity mismatch, registry lookup error, or publication failure stops the
job. The job still polls the registry until every public package answers at the release version,
failing if one is missing after about ten minutes, before triggering sample dependency updates.

`yarn publish-version <version>` still prepares the workspaces, packs them, and runs the same
publication checks locally. Before a 5.0.0 release, update the Components major window in
`scripts/generate-compat-manifest.mjs`: package policies, `toolingCompatibility` ranges, and the
support-window values and checks in `validateCompatibilityManifest`. Also update
`Migrator/lib/compatibility.js`: `validateBundledManifest` currently requires source `>=3 <4` and
target `>=4 <5`. Otherwise manifest validation or bundled migrator preflight rejects the release.
The workflow fails explicitly when a release-bearing merge cannot be associated with a valid
version label.

## Manual recovery

If the pack job succeeded but the publish job failed, select **Re-run failed jobs** on the original
workflow run while its release artifact is still available. Do not re-run all jobs or dispatch a new
run: that can rebuild the tarballs. The publish job retries from the original artifact, even when
only registry verification failed. If integrity differs or the artifact is no longer available,
stop and investigate; do not repack to bypass the check.

`workflow_dispatch` is the recovery path when an automatic release did not run. Supply the exact
version and the original merged pull request's consumer-facing release notes. Do not use a new
version merely to recover automation.

If `main` changes `.github/workflows` after a merge while its Publish run waits, creating the
older commit's release tag can fail with `403 Resource not accessible by integration`.
`GITHUB_TOKEN` cannot grant the workflows permission needed for that ref creation, even with
`contents: write` ([ref API permissions](https://docs.github.com/en/rest/git/refs#create-a-reference),
[reported older-commit restriction](https://github.com/orgs/community/discussions/121022)).
The release action creates the tag in its post step, at the end of the `release` job. When the
action has decided to publish, the **Check release target workflow files** step runs before that
post step, fetches the target SHA and current `origin/main`, and fails with “Main changed workflow
files after this merge” when their workflow files differ. Runs that release nothing are not checked.
Dispatch Publish from current `main` with the same version and notes, or let the next release carry
it. Re-running the old run still targets the old commit.

Repository `contents: write` is scoped only to the `release` job, which creates the release and tag;
its `issues: write` lets the release action close delivered issues. The workflow default stays
`contents: read`: dependency verification and publication do not write repository contents. The npm
job separately needs `id-token: write` for trusted publishing; cross-repository dispatches use
`PAT_DOCUMENTATION`, not `GITHUB_TOKEN`.

The npm job uses trusted publishing through GitHub Actions OIDC (`id-token: write`) and npm 11.5.1
or newer. Every existing package must trust this repository and `.github/workflows/publish.yml`.
A brand-new npm package must receive a one-time authenticated bootstrap publication before trusted
publishing can be configured; do not begin a multi-package release until all package records and
trusted publishers are ready.

`@cratis/components.locale.nb` is a private workspace until the npm owner bootstraps the name.
Publish a placeholder `0.0.0-bootstrap` under a non-default tag, configure trusted publishing for
this repository's `publish.yml`, then remove the workspace's `private` flag and add it to the
public compatibility-manifest policy before enabling normal releases. Until then the catalog is
available from source and CI verifies it, but automated releases skip it.

## Components 3 maintenance releases

Components 3 is in maintenance support and is released from the `support/3.x` branch, never from
`main`. Land a fix there through a pull request, then dispatch the support branch's `publish.yml`
with the exact 3.x version:

```bash
gh workflow run publish.yml --ref support/3.x -f version=3.x.y
```

In the GitHub form, choose **Use workflow from: support/3.x**. Dispatching on `main` runs the
4.x publish workflow, which refuses a version from an older major.

The support branch's workflow:

- refuses to run anywhere but `support/3.x`, or for a version that is not a new 3.x version;
- builds, lints, and tests before publishing, in a job that cannot write to the repository;
- publishes `@cratis/components` and `@cratis/eslint-plugin-components` under the `v3-lts`
  dist-tag. `publish-version` refuses to publish without a non-`latest` tag, so npm `latest` stays
  on the current major. Applications depending on `^3.x` still receive the release through their
  range;
- skips packages already on the registry at that version, so re-running a failed run continues
  where it stopped;
- verifies that both packages reached the registry under `v3-lts` and that `latest` did not move;
  and
- then pushes a plain `v3.x.y` git tag. It creates no GitHub release, so GitHub never marks a 3.x
  release as the repository's latest release. The release action on `main` versions from the
  highest release, so 3.x tags do not affect it.

If both packages show the version under `v3-lts` but the tag was never pushed, push it at the
dispatched commit: `git tag v3.x.y <commit> && git push origin v3.x.y`. If a publish ever moves
`latest` to 3.x, restore it with an npm account that can manage the package:
`npm dist-tag add @cratis/components@<current 4.x version> latest`, and the same for
`@cratis/eslint-plugin-components`.

## Release evidence and verification

`.github/workflows/javascript-build.yml` generates retained archives, SHA-256/SHA-512 manifests,
and archive-bound CycloneDX 1.6 SBOMs for all eight packages. The evidence job is read-only and does
not publish.

After publication, verify all eight registry versions, public visibility, dist-tags, provenance,
package exports, and exact-version installation. Create or verify the Git tag and GitHub release only
for the version that was actually published.
