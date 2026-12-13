# Project library

[Professional work](https://dmoliveira.github.io/) · [Experiments](https://dmoliveira.github.io/?collection=experiments) · [All projects](https://dmoliveira.github.io/?collection=all) · [GitHub profile](https://github.com/dmoliveira)

One catalog powers a static Astro gallery and the `dmoliveira/dmoliveira` profile README. Search, sorting, saved projects and recent activity run locally in the browser.

## Update a project

Edit [projects.yml](projects.yml) and commit to `main`. The keys are repository names. Order determines the default gallery order. Use `featured: true` on professional projects to show them on the profile.

```yaml
example-repo:
  title: Example
  category: tools
  description: A short sentence about what someone can do with the project.
  tags: [Python, CLI]
  featured: true
```

| Collection | Categories |
| --- | --- |
| Professional | `agents`, `computer-vision`, `tools`, `research` |
| Experiments | `games`, `learning`, `personal`, `other` |

- Use `path: guide/#demo` for a specific destination inside a Pages site, or `hidden: true` to exclude it.
- For a custom illustration, place a 2.56:1 WebP in `public/covers/` and set `cover` to its filename without the extension. Otherwise a live site's screenshot is used.
- New public, non-fork Pages repositories appear automatically under **Experiments → Other** until categorized. The profile and library repositories are excluded. Unpublished sites link to GitHub until their Pages URLs respond successfully.
- The profile introduction and table layout live in [src/pages/profile.md.ts](src/pages/profile.md.ts). The profile README is generated; edit the source here.

## Publishing

The [Pages workflow](https://github.com/dmoliveira/dmoliveira.github.io/actions/workflows/pages.yml) runs on pushes, daily at 17:17 UTC and on demand. It discovers public projects, checks their URLs, refreshes previews, builds and tests the site, then publishes the gallery and [profile.md](https://dmoliveira.github.io/profile.md).

The [profile workflow](https://github.com/dmoliveira/dmoliveira/actions/workflows/profile.yml) runs daily at 18:43 UTC and commits `README.md` only if the published Markdown changed. To publish immediately, run it after the Pages deployment completes. Each workflow uses only its own repository's token.

## Local development

Use Node.js 24 or newer. The committed catalog snapshot and WebP files allow local development without calling GitHub.

```sh
npm ci
npm run dev
```

To refresh discovery and run the production checks:

```sh
npx playwright install --only-shell chromium
npm run sync
npm run check
npm run build
npm test
```

For an installed Chrome browser, use `CHROME_CHANNEL=chrome` with `npm run sync` and `npm test`. The sync command updates `src/sites.json` and `public/previews/` locally. CI publishes refreshed data in its build artifact.
