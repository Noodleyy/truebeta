# npm with all dependency install scripts disabled

We use the npm that ships with Node 26 (11.x), not pnpm or Yarn, because it is the industry standard and needs no extra tool. To protect against hijacked-maintainer attacks like the Axios compromise, `.npmrc` sets `ignore-scripts=true` (no dependency may run an install script) and `min-release-age=7` (no version younger than 7 days is installed); Dependabot uses the same 7-day cooldown for version updates, while security updates are not delayed. Do not "fix" a package that fails without its install script by turning scripts back on: revisit this ADR instead.

## Considered Options

- **pnpm**: blocks install scripts per package and refuses undeclared ("phantom") imports, but is an extra tool to install. Rejected for that.
- **Yarn Berry**: Plug'n'Play friction with editors and tooling, and less widely used. Rejected.
- **npm 12**: has a per-package `allowScripts` allowlist, but Node 26 does not ship it. Not needed while nothing in our stack requires an install script.

## Consequences

- npm does not stop code from importing undeclared packages; a lint check for that may be added with the testing/CI setup.
- If a dependency really needs an install script, move to npm 12's `allowScripts` (ideally once Node bundles npm 12) rather than disabling `ignore-scripts`.
- `devEngines` pins npm 11.x (>=11.21.3) and Node 26 with `onFail: "error"`, plus `engine-strict=true`; CI installs with `npm ci` and runs `npm audit signatures`.
