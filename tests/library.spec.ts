import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('professional landing page, vision case study and shareable games filter', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', {name:'AI Observatory'})).toBeVisible();
  await expect(page.getByText('Sudoku Sakura')).not.toBeVisible();
  await page.getByRole('button', {name:'Computer vision', exact:true}).click();
  await expect(page.getByRole('link', {name:'Real-time computer vision', exact:true})).toHaveAttribute('href', /#listing-features$/);
  await expect(page.getByRole('heading', {name:'AI Observatory'})).not.toBeVisible();
  await page.getByRole('link', {name:/Experiments/}).click();
  await page.getByRole('button', {name:'Games', exact:true}).click();
  await page.reload();
  await expect(page.getByText('Sudoku Sakura')).toBeVisible();
  await expect(page.getByText('Verso')).not.toBeVisible();
  await expect(page.locator('article[data-collection=professional]:visible')).toHaveCount(0);
});

test('global search, exact tags, sorting and saved projects work on mobile', async ({page}) => {
  await page.setViewportSize({width: 375, height: 812});
  await page.goto('/');
  await page.keyboard.press('/');
  await page.keyboard.type('ai-poems');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('button', {name:'Save Verso'}).click();
  await page.getByRole('link', {name:'Languages', exact:true}).click();
  await expect(page.getByText('Learn Chinese')).toBeVisible();
  await expect(page.getByText('Mental Math Sprint')).not.toBeVisible();
  await page.getByLabel('Sort projects').selectOption('name');
  const titles = await page.locator('article:visible h2').allTextContents();
  expect(titles).toEqual([...titles].sort((a,b) => a.localeCompare(b)));
  await page.getByRole('button', {name:'List view'}).click();
  await page.locator('[data-scope=saved]').click();
  await page.reload();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Verso', exact: true })).toBeVisible();
  await expect(page.getByRole('button',{name:'List view'})).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', {name:'Remove Verso from saved'}).click();
  await expect(page.getByText('No saved projects yet')).toBeVisible();
});

test('keyboard search and Surprise me stay within the current selection', async ({page}) => {
  await page.goto('/?category=games&sort=name');
  const titles = await page.getByRole('article').locator('h2').allInnerTexts();
  expect(titles.length).toBeGreaterThan(1);
  const search = page.getByRole('searchbox');
  const tour = page.getByRole('button', { name: 'Surprise me' });
  const preview = page.locator('#preview');
  await search.press('Enter');
  await expect(preview).toHaveAccessibleName(titles[0]);
  await page.keyboard.press('Escape');
  await tour.click();
  const picked = await page.locator('#preview-title').innerText();
  expect(titles).toContain(picked);
  await page.keyboard.press('Escape');
  await tour.click();
  await expect(preview).not.toHaveAccessibleName(picked);
  expect(titles).toContain(await page.locator('#preview-title').innerText());
  await page.keyboard.press('Escape');
  await search.fill('no-matching-project-947');
  await expect(tour).toBeDisabled();
  await search.press('Enter');
  await expect(preview).toBeHidden();
});

test('tours cross collections, share a stop and return to the chosen mobile topic', async ({page}) => {
  await page.setViewportSize({width: 320, height: 568});
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const topic = page.getByLabel('Filter by topic');
  await topic.selectOption('tools');
  const selection = page.url();
  await page.getByRole('button', { name: 'Take the Languages tour' }).click();
  const dialog = page.locator('#preview');
  await expect(dialog).toHaveAccessibleName('Spanish Immersion');
  await page.keyboard.press('ArrowRight');
  await expect(dialog).toHaveAccessibleName('Learn Chinese');
  await dialog.getByRole('button', { name: 'Save project' }).click();
  await dialog.getByRole('button', { name: 'Copy tour link' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Tour link copied');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(selection);
  await expect(topic).toHaveValue('tools');
  await page.goto(link);
  await expect(dialog).toHaveAccessibleName('Learn Chinese');
  await dialog.getByRole('button', { name: 'Next project' }).click();
  await expect(dialog).toHaveAccessibleName('Verso');
});

test('every card and image resolves to the same destination as the profile', async ({page, request}) => {
  const profile = readFileSync('dist/profile.md','utf8');
  await page.goto('/?collection=all');
  const cards = await page.getByRole('article').evaluateAll(items => items.map(item => ({
    href: item.querySelector('a.primary')!.getAttribute('href')!,
    image: item.querySelector('img')?.getAttribute('src'),
    thumbnail: item.querySelector('img')?.getAttribute('srcset')?.split(' ')[0],
  })));
  expect(new Set(cards.map(c => c.href)).size).toBe(cards.length);
  for (const {href, image, thumbnail} of cards) {
    expect(profile).toContain(`](${href})`);
    if (image) expect((await request.head(image)).ok()).toBe(true);
    if (thumbnail) expect((await request.head(thumbnail)).ok()).toBe(true);
  }
  expect(profile.split('## Selected work')[1].split('</table>')[0]).not.toMatch(/ai-word-puzzle|play-sudoku-online/);
});

test('previews use screenshots, follow the filtered order and reopen from shared links', async ({page}) => {
  await page.goto('/?category=games&sort=name');
  const games = page.getByRole('article');
  const firstTitle = await games.first().locator('h2').innerText();
  const secondTitle = await games.nth(1).locator('h2').innerText();
  const secondUrl = await games.nth(1).locator('.primary').getAttribute('href');
  await games.first().getByRole('button', {name: `Preview ${firstTitle}`}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAccessibleName(firstTitle);
  await expect(dialog.locator('img')).toHaveAttribute('src', /^\/previews\//);
  await page.keyboard.press('ArrowRight');
  await expect(dialog).toHaveAccessibleName(secondTitle);
  await expect(dialog.getByRole('link', {name:'Open project'})).toHaveAttribute('href', secondUrl!);
  const id = new URL(page.url()).searchParams.get('project');
  const permalink = new URL(`/projects/${id}/`, page.url()).href;
  await expect(dialog.getByRole('link', {name:'Details'})).toHaveAttribute('href', permalink);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await dialog.getByRole('button', { name:'Copy project link' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Project link copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(permalink);
  await page.goto(`/?project=${id}`);
  await expect(dialog).toHaveAccessibleName(secondTitle);
  await dialog.getByRole('button', {name:'Save project'}).click();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page).toHaveURL(/\/\?collection=experiments$/);
  await expect(page.getByRole('button', {name:`Remove ${secondTitle} from saved`})).toBeVisible();
});

test('search and answer engines can reach each canonical project without JavaScript', async ({ browser, request, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto('/');
  const links = await page.locator('article .detail').evaluateAll(items => items.map(a => a.getAttribute('href')!));
  const canonical = 'https://dmoliveira.github.io';
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const guide = await (await request.get('/llms.txt')).text();
  expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${canonical}/sitemap.xml`);
  const graph = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)['@graph'];
  const list = graph.find((node: Record<string,string>) => node['@type'] === 'CollectionPage').mainEntity;
  expect(list.itemListElement.map((item: { url: string }) => item.url)).toEqual(links.map(path => canonical + path));
  expect(sitemap.match(/<loc>/g)).toHaveLength(links.length + 1);
  for (const path of links) {
    expect(sitemap).toContain(`<loc>${canonical}${path}</loc>`);
    expect(guide).toContain(`](${canonical}${path})`);
    const response = await request.get(path);
    expect(response.ok()).toBeTruthy();
    const html = await response.text();
    expect(html).toContain(`rel="canonical" href="${canonical}${path}"`);
    expect(html).toContain(`property="og:url" content="${canonical}${path}"`);
  }
  await page.getByRole('link', { name: 'Details for AI Observatory' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('AI Observatory');
  await expect(page.locator('.overview p')).toContainText('Langfuse');
  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  const social = await request.get(new URL(image!).pathname);
  expect(social.headers()['content-type']).toContain('image/jpeg');
  await page.close();
});

test('the skyline animates automatically, remembers pause and respects reduced motion', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const canvas = page.locator('.skyline canvas');
  await expect(canvas).toHaveClass('ready');
  const frame = () => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL('image/jpeg', .5));
  const first = await frame();
  await expect.poll(async () => (await frame()) !== first).toBe(true);
  await page.getByRole('button', { name: 'Pause animation' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Play animation' }).click();
  await expect(canvas).toHaveClass('ready');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.locator('#motion')).toBeHidden();
  await expect(page.locator('.skyline img')).toBeVisible();
  expect(await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.endsWith('/tram.webp')))).toBe(false);
});

test('3D shelf follows filters and shares the selected book, including through previews', async ({page}) => {
  await page.goto('/?category=games&sort=name');
  const first = page.getByRole('article').first();
  const second = page.getByRole('article').nth(1);
  const firstTitle = await first.locator('h2').innerText();
  const secondTitle = await second.locator('h2').innerText();
  const secondUrl = await second.locator('.primary').getAttribute('href');
  const id = await second.getAttribute('data-id');
  if (await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) {
    await expect(page.locator('.book-stage > canvas')).toHaveAttribute('data-engine', /three\.js/);
  }
  await page.getByRole('button', {name:'Explore in 3D'}).click();
  const reader = page.locator('#reader');
  await expect(reader.locator('#book-name')).toHaveText(firstTitle);
  await page.keyboard.press('ArrowRight');
  await expect(reader.locator('#book-name')).toHaveText(secondTitle);
  expect(new URL(page.url()).searchParams.get('book')).toBe(id);
  await page.reload();
  await expect(reader).toBeVisible();
  await expect(reader.getByRole('link', {name:'Open project'})).toHaveAttribute('href', secondUrl!);
  await reader.getByRole('button', {name:'Pause rotation'}).click();
  await reader.getByRole('button', {name:'Resume rotation'}).click();
  await reader.getByRole('button', {name:'Flip book'}).click();
  await expect(reader.getByRole('button', {name:'Resume rotation'})).toBeVisible();
  await reader.getByRole('button', {name:'Preview'}).click();
  await expect(page.locator('#preview')).toHaveAccessibleName(secondTitle);
  await page.keyboard.press('Escape');
  await expect(page.locator('#preview')).toBeHidden();
  await expect(reader).toBeVisible();
  await reader.getByRole('button', {name:'Previous book'}).click();
  await expect(reader.locator('#book-name')).toHaveText(firstTitle);
  await page.keyboard.press('Escape');
  await expect(reader).toBeHidden();
  await expect(page).not.toHaveURL(/view=3d/);
  await expect(page.getByRole('button', {name:'Games', exact:true})).toHaveAttribute('aria-pressed', 'true');
  await page.goto(`/?view=3d&book=${id}`);
  await expect(reader.locator('#book-name')).toHaveText(secondTitle);
});

test('the shelf remains rotatable without WebGL or automatic animation', async ({page}) => {
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.setViewportSize({width: 375, height: 812});
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
      apply: (fn, canvas, args) => args[0] === 'webgl2' ? null : Reflect.apply(fn, canvas, args),
    });
  });
  await page.goto('/?view=3d&category=computer-vision');
  const reader = page.locator('#reader');
  const book = reader.locator('.paper-book');
  await expect(book).toBeVisible();
  await expect(reader.locator('#spin-book')).toBeHidden();
  await expect(reader.locator('#book-next')).toBeDisabled();
  const before = await book.getAttribute('style');
  await reader.getByRole('button', {name:'Flip book'}).click();
  await expect(book).not.toHaveAttribute('style', before!);
  const flipped = await book.getAttribute('style');
  const bounds = (await reader.locator('.book-stage').boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * .8, bounds.y + bounds.height / 2, {steps: 6});
  await page.mouse.up();
  await expect(book).not.toHaveAttribute('style', flipped!);
  expect(await reader.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await reader.getByRole('button', {name:'Open book'}).click();
  await expect(reader.locator('.passage p')).toContainText('45 property features');
  await page.keyboard.press('ArrowRight');
  await expect(reader.locator('.passage p')).toContainText('solar panels');
  await expect(reader.locator('.turning-sheet')).toHaveCount(0);
  await reader.getByRole('button', {name:'Next page'}).click();
  await expect(book).toBeVisible();
});

test('a reader can open, bookmark and share a field note from a filtered card', async ({page}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/?category=agents&sort=name');
  const opener = page.getByRole('button', {name:'Read AI Observatory in 3D'});
  await opener.click();
  const reader = page.locator('#reader');
  await expect(reader).toHaveAccessibleName('AI Observatory · Overview');
  await expect(reader).not.toHaveClass(/opening/);
  await expect(reader.locator('.passage p')).toContainText('OpenTelemetry');
  await expect(reader.getByRole('link', {name:'Source code'})).toHaveAttribute('href', /github\.com\/dmoliveira\/coding-agent-observability/);
  await reader.getByRole('button', {name:'Save project'}).click();
  await reader.getByRole('button', {name:'Field notes'}).click();
  await expect(reader).toHaveAccessibleName('AI Observatory · Field notes');
  await reader.getByRole('button', {name:'Enlarge project preview'}).click();
  await expect(page.locator('#preview')).toHaveAccessibleName('AI Observatory');
  await page.keyboard.press('Escape');
  await expect(page.locator('#preview')).toBeHidden();
  await expect(page).toHaveURL(/page=notes/);
  await reader.getByRole('button', {name:'Copy book link'}).click();
  await expect(reader.getByRole('status')).toHaveText('Book link copied');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toEqual(new URL('/?view=3d&book=coding-agent-observability&page=notes', page.url()).href);
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(page.getByRole('button', {name:'Remove AI Observatory from saved'})).toBeVisible();
  await page.goto(link);
  await expect(reader).toHaveAccessibleName('AI Observatory · Field notes');
  await expect(reader.getByRole('button', {name:'Remove from saved'})).toHaveAttribute('aria-pressed','true');
  await expect(reader.locator('.passage p')).toContainText('Docker Compose');
});

test('contents and page turns follow the sorted selection and reopen from project pages', async ({page}) => {
  await page.goto('/?category=games&sort=name&view=3d');
  const reader = page.locator('#reader');
  await reader.getByRole('button', {name:'Open book'}).click();
  await reader.getByRole('button', {name:'Contents'}).click();
  const titles = await page.locator('article:not([hidden]) h2').allTextContents();
  const index = page.locator('.volumes button');
  await expect(index).toHaveCount(titles.length);
  for (const [i, title] of titles.entries()) await expect(index.nth(i)).toContainText(title);
  await index.nth(1).click();
  await expect(reader).toHaveAccessibleName(`${titles[1]} · Overview`);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(reader).toHaveAccessibleName(`${titles[2]} · Overview`);
  await page.keyboard.press('ArrowLeft');
  await expect(reader).toHaveAccessibleName(`${titles[1]} · Field notes`);
  await reader.getByRole('link', {name:'Details'}).click();
  await page.getByRole('link', {name:`Read ${titles[1]} in 3D`}).click();
  await expect(reader).toHaveAccessibleName(`${titles[1]} · Overview`);
  await reader.getByRole('button', {name:'Shelf',exact:true}).click();
  await expect(reader.locator('#book-name')).toHaveText(titles[1]);
});
