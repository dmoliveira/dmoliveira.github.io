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
  await expect(page.getByText('Verso')).toBeVisible();
  await expect(page.getByRole('button',{name:'List view'})).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', {name:'Remove Verso from saved'}).click();
  await expect(page.getByText('No saved projects yet')).toBeVisible();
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
