# Documentation website and GitHub Pages

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [What gets published](#what-gets-published)
- [Build locally](#build-locally)
- [Preview and edit](#preview-and-edit)
- [Enable and publish Pages](#enable-and-publish-pages)
- [Connect the npm package](#connect-the-npm-package)
- [Maintenance and checks](#maintenance-and-checks)

## What gets published

The website uses VitePress with an isolated development package in `website/`.
Its tooling is not a dependency of the published table library. README remains
the complete package overview; existing Markdown guides are the source for the
website, not a second set of manually maintained documentation.

Installing `vuetable-next` from npm does not download the website, VitePress or
the Pages deployment configuration. The library's `files` allowlist excludes
`website/` and `.github/`, including generated site assets. Package verification
checks the actual `npm pack` file inventory to keep those files excluded.
Cloning the GitHub repository still includes the website source so contributors
can maintain it; installing its development tools is a separate command.

The project address is:

```text
https://artles777.github.io/vuetable-next/
```

Pages uses GitHub Actions in the canonical repository. Check the latest
deployment in Actions and verify the site in a browser before an npm release.
The default `/vuetable-next/` base is required for a project website.
If the repository name or host changes, rebuild with the appropriate
`DOCS_BASE_PATH`; do not move generated HTML without rebuilding its links.

The site includes the guides, complete README overview, changelog, contribution
instructions and live packed-library demos. Each demo runs in its own document
so Vue 2.6, Vue 2.7 and Vue 3 do not share an application runtime. The Vue 3
factory playground is intentionally not offered for Vue 2.

Only selected demo assets, read-only example sources and standalone StackBlitz
projects are exported. Each sandbox contains an explicit set of example files,
build configuration and the freshly packed library snapshot, not the repository
or its development environment. `node_modules`, env files, private consumer
manifests and source maps are not published. Generated content and build output
are ignored by Git. Sandbox tooling is not included in the npm library package.

## Build locally

Use the repository's Node.js 22 environment. Install root development tools as
described in [Contributing](../CONTRIBUTING.md), then install the isolated site:

```sh
npm --prefix website install --package-lock=false
npm run docs:test
npm run docs:build
```

The root repository intentionally does not track package-manager lockfiles;
`npm ci` is not its installation command. The site tooling is pinned separately
in its private package manifest, without adding it to library dependencies.
The website pins VitePress 1.6.4 and overrides its Vite dependency to 6.4.6 to
avoid the older toolchain's reported vulnerabilities. This intentionally crosses
VitePress's declared Vite range: keep the complete build, preview and dev/HMR
checks when updating either version, rather than relying on dependency
resolution or an audit result alone.

`docs:build` creates one new npm archive using the existing prepack checks,
installs it into three isolated Vue consumers, runs their compatibility checks,
exports the browser assets and builds the site. It then verifies local links,
images, embedded demos and fragment identifiers under the project base.

The deployable output is `website/.vitepress/dist`. Upload this output only,
not the repository or the generated consumer directories.

## Preview and edit

After a complete build:

```sh
npm run docs:preview
```

Open the `/vuetable-next/` path on the local server. The default preview uses
port 8000 and fails if it is occupied rather than silently moving to a different
port. Do not stop a neighbouring application's server to free that port.

For Markdown or site-theme changes:

```sh
npm run docs:dev
```

Edit `docs/*.md` or the root README, then restart the content-generation command
to copy the Markdown guides into the website's ignored generated source. Edit
the website's theme and landing pages in `website/`, not the generated files.
Buttons, tabs, fields, panels and colors come from the shared
[design system](../website/pages/design-system.md), which the live demos use too.

For faster local iteration, an explicitly retained full consumer manifest can
be reused:

```sh
VUETABLE_DOCS_MANIFEST=/absolute/path/to/consumers.json npm run docs:build
```

The manifest must contain all three runtimes, the complete showcase assets and
the same package version as the checkout. This is a local iteration shortcut:
matching version strings do not prove that consumer assets include uncommitted
source changes. Use the default fresh build before deployment or a release.

The lower-level `npm --prefix website run build` only builds the documentation
content and existing exported demos. Use the root `docs:build` command for the
complete checked pipeline.

## Enable and publish Pages

Pages is already enabled in the canonical repository. Preparing the site locally
does not publish it. After changes have been reviewed and pushed with the
maintainer's approval:

1. In the canonical repository, confirm **Settings → Pages → Build and deployment
   → Source → GitHub Actions**. Keep the intended `github-pages` environment
   protection rules in place.
2. Open **Actions → Documentation → Run workflow**, select `main`, and leave
   **Publish the verified site to GitHub Pages** unchecked for a build-only run.
3. Check that the build succeeds and produces the Pages artifact.
4. When publication is approved, run the workflow on `main` with publication
   checked. Approve the environment deployment if required by the repository.
5. Open the deployment URL from that run. Check the home page, search, guide
   anchors, direct-page refreshes and the demos for all three Vue versions.

The workflow has no push, pull-request or npm-publish trigger. Both jobs are
restricted to canonical `main`; the deploy job runs only when explicitly
requested and uses the artifact from that same successful build. Only that job
has Pages/OIDC write permissions. No personal access token is required by this
workflow, and it does not enable Pages or change repository settings for you.

## Connect the npm package

The package homepage and leading README documentation links point to the Pages
site. Before publishing the package, confirm a successful deployment
and complete the browser checks above. The package homepage is:

```text
https://artles777.github.io/vuetable-next/
```

Retain a GitHub documentation fallback. Rebuild and inspect the final npm archive
after changing metadata/README, then follow the existing release checks for the
package version, changelog date, authentication and registry state. A website
does not require a separate package patch release if it is prepared before the
pending library release.

Later site-only changes can be deployed independently of npm. A library fix
discovered while preparing an example still follows the normal package release
process; it is not silently bundled into a documentation-only deployment.

## Maintenance and checks

```sh
npm run docs:test
npm run docs:build
npm run docs:check
npm run lint
git diff --check
```

Inspect the homepage and guide navigation at desktop and mobile widths. In the
demos, check runtime switching, theme controls, sorting, selection, accordion
detail rows, row/column dragging and the Vue 3 factory. Open a demo from the site and directly by its URL:
plain HTML examples must not be handled as VitePress document routes.

The initial manual workflow deliberately avoids publishing unfinished library
changes on every push. Any future automatic-deployment trigger should be a
separate reviewed change.
