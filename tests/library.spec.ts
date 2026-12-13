import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('professional landing page, vision case study and shareable games filter', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', {name:'AI Observatory'})).toBeVisible();
  await expect(page.getByText('Sudoku Sakura')).not.toBeVisible();
  await page.getByRole('button', {name:'Computer vision', exact:true}).click();
  await expect(page.getByRole('link', {name:'Real-time computer vision'})).toHaveAttribute('href', /#listing-features$/);
  await expect(page.getByText('AI Observatory')).not.toBeVisible();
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
    href: item.querySelector('a')!.getAttribute('href')!,
    image: item.querySelector('img')?.getAttribute('src'),
  })));
  expect(new Set(cards.map(c => c.href)).size).toBe(cards.length);
  for (const {href, image} of cards) {
    expect(profile).toContain(`](${href})`);
    if (image) expect((await request.head(image)).ok()).toBe(true);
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
  await page.goto(`/?project=${id}`);
  await expect(dialog).toHaveAccessibleName(secondTitle);
  await dialog.getByRole('button', {name:'Save project'}).click();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page).toHaveURL(/\/\?collection=experiments$/);
  await expect(page.getByRole('button', {name:`Remove ${secondTitle} from saved`})).toBeVisible();
});
