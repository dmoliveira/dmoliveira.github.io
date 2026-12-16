# Project library

[Professional work](https://dmoliveira.github.io/) · [Labs tour](https://dmoliveira.github.io/?tour=labs) · [3D library](https://dmoliveira.github.io/?view=3d) · [Experiments](https://dmoliveira.github.io/?collection=experiments) · [All projects](https://dmoliveira.github.io/?collection=all) · [GitHub profile](https://github.com/dmoliveira)

One catalog powers a static Astro gallery and the `dmoliveira/dmoliveira` profile README. Search, sorting, saved projects and recent activity run locally in the browser.

Press `/` to search and `Enter` to preview the first result. **Surprise me** picks a project from the current selection. Use the arrow keys to browse previews, or choose **Details** to open a project's permanent page.

## Update a project

Edit [projects.yml](projects.yml) and commit to `main`. The keys are repository names. Order determines the default gallery order. Use `featured: true` on professional projects to show them on the profile.

```yaml
example-repo:
  title: Example
  category: tools
  description: A short sentence about what someone can do with the project.
  headline: Example – Short descriptive page title
  summary: A self-contained description for the project page and link previews.
  question: What would someone want to know before trying this project?
  answer: A concrete answer with an example or a first step.
  artwork: A description of the cover illustration for screen readers.
  tags: [Python, CLI]
  featured: true
```

| Collection | Categories |
| --- | --- |
| Professional | `machine-learning`, `agents`, `computer-vision`, `tools`, `research` |
| Experiments | `games`, `learning`, `personal`, `other` |

- Use `path: guide/#demo` for a specific destination inside a Pages site, or `hidden: true` to exclude it.
- Use `previewPath: '?view=compare'` to capture a different view, or `previewSelector: '#demo'` to capture a single element. Previews load only first-party resources.
- For an illustration, add `public/covers/<repo>.webp` or set `cover` to a different filename without the extension. Use a 2:1 crop at 960 × 480. Screenshots appear in the preview dialog and provide fallback covers for new sites.
- Set `focus` to reposition the illustration on the narrower book cover and inside plate (0 = left, 50 = centre, 100 = right).
- For wide subjects that need a separate portrait composition, add a 3:4 print at `public/plates/<repo>.webp`. The two-page reader uses it on the inside cover; mobile keeps the landscape illustration.
- New public, non-fork Pages repositories appear automatically under **Experiments → Other** until categorized. The profile and library repositories are excluded. Unpublished sites link to GitHub until their Pages URLs respond successfully.
- The profile introduction and table layout live in [src/pages/profile.md.ts](src/pages/profile.md.ts). The profile README is generated; edit the source here.

## Discovery and sharing

Each project has a static `/projects/<repo>/` page. Add `summary`, `question` and `answer` to provide context beyond the card. `headline` defaults to `title`; `summary` defaults to `description`. The build generates the canonical links, JSON-LD, social cards, [sitemap](https://dmoliveira.github.io/sitemap.xml) and [plain-text directory](https://dmoliveira.github.io/llms.txt). Filter URLs resolve to the gallery canonical. Existing `/?project=<repo>` links still open the quick preview.

## 3D shelf

Drag a book to rotate it or select a side book to bring it forward. **Explore in 3D** opens the large reader. Use the arrows to browse the current search results, flip the cover to read the back, or open a preview. Dragging or flipping stops the automatic rotation; use the play button to resume. Share the address bar URL to reopen that selection (`?view=3d&book=<repo>`).

Select **Open book** or the centre cover to read the illustrated overview. Turn the page for **Field notes**, including the project's question, answer and screenshot. Use the arrows, folded page corner or a horizontal swipe. Continue to the next project in the selection, or jump via **Contents**. The ribbon toggles the same saved state as the gallery. **Copy book link** shares the current page independently of local filters and bookmarks, for example [computer vision field notes](https://dmoliveira.github.io/?view=3d&book=my-cv-public&page=notes).

`src/shelf.ts` manages the camera poses, selection and input. `src/book-scene.ts` uses Three.js WebGLRenderer, rounded meshes, directional lights and raycasting. `src/jacket.ts` prints the catalog artwork, title, category and description onto textures shared with the CSS 3D fallback. Only the books in view keep their GPU textures. The motion preference applies to both the shelf and the Melbourne scene.

`src/components/BookPages.astro` produces an inert template per project. `src/folio.ts` mounts a spread on demand and animates its two-sided leaf. Text remains selectable, and screenshots load only when requested. Once the hinged cover opens, the WebGL animation stops until the reader returns to the shelf.

## Artwork

The Melbourne banner and original covers were created with [Codex Image CLI](https://github.com/dmoliveira/codex-image-cli). The Labs covers draw on each project's GitHub and Pages artwork. The portrait in [About this library](https://dmoliveira.github.io/#diego) comes from the [SpectraLab sticker sheet](https://dmoliveira.github.io/spectralab-3d-oscilloscope/stickers.webp). Each illustration uses a different subject with the same editorial print style: deep navy, petrol teal, warm apricot highlights, atmospheric layers and fine ink grain. Keep the subject near the center and omit words, labels and frames. Generate artwork locally, crop and compress it, then commit the finished WebP. The scheduled workflow only captures website screenshots.

The build makes 480px thumbnails and 1200 × 630 JPEG social previews from the catalog images. The animated header uses a Three.js camera with a 2D canvas renderer. `public/tram.webp` and `public/riverbank.webp` are a cutout and a background patch aligned to the 2400 × 960 panorama in `src/skyline.ts`. The static picture works without JavaScript. Animation loads after the picture, pauses offscreen or during previews, and honours the pause button and reduced-motion preference.

The separate GitHub profile banners in `src/banners.ts` embed the desktop and mobile WebP prints in self-contained SVGs. A short light trail plays once. The README selects the still images for readers who prefer reduced motion.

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

To recapture a preview after a deployment finishes or its `previewPath` changes, run `npm run sync -- <repository-name>`. You can pass multiple repository names.
