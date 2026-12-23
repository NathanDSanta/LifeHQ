# Contributing to LifeHQ

## Branches

- `develop`: everyday work. Every change arrives through a pull request.
- `main`: only working, released code. A pull request from `develop` to `main` is a release.
- `gh-pages`: the website. Kept apart so docs never mix with app code.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/): `feat: add a hobbies page`,
`fix: keep widgets inside the grid`, `docs: explain the GitHub App setup`. Keep them short and clear.

## Releasing

1. On `develop`, bump `version` in `package.json` (SemVer) and move the `[Unreleased]`
   notes in `CHANGELOG.md` under the new version.
2. Open a pull request from `develop` to `main` and merge it once checks pass.
3. The Release workflow tests on Linux and Windows, builds installers and publishes `vX.Y.Z`.

## Running locally

```sh
npm install
npm run tauri dev     # the desktop app
npm run dev           # the UI alone in a browser, with a demo vault
npm test              # UI unit tests
npm run check         # TypeScript and Svelte checks
cargo test --workspace
```

On Linux you also need the WebKitGTK development packages; see the wiki's
[Development](https://github.com/NathanDSanta/LifeHQ/wiki/Development) page.

## Code style

Small functions, clear names, comments that say _why_. `npm run format` before committing.
