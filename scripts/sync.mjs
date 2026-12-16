import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { parse } from 'yaml';

const owner = 'dmoliveira';
const origin = `https://${owner}.github.io`;
const overrides = parse(readFileSync('projects.yml', 'utf8'));
const snapshot = 'src/sites.json';
const previous = existsSync(snapshot) ? JSON.parse(readFileSync(snapshot, 'utf8')) : {};
const refresh = new Set(process.argv.slice(2));
const sites = {};
const queue = [];
mkdirSync('public/previews', { recursive: true });
mkdirSync('src', { recursive: true });

async function get(url, headers = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
      if (response.status >= 500) throw Error(`${response.status}: ${url}`);
      return response;
    } catch (error) {
      if (attempt) throw error;
    }
  }
}

// Read the public owner feed, not the signed-in user's private repositories.
const headers = process.env.GH_TOKEN ? { Authorization: `Bearer ${process.env.GH_TOKEN}` } : {};
for (let page = 1; ; page++) {
  const response = await get(`https://api.github.com/users/${owner}/repos?type=owner&sort=full_name&per_page=100&page=${page}`, headers);
  if (!response.ok) throw Error(`GitHub returned ${response.status}`);
  const repos = await response.json();
  for (const repo of repos) {
    if (!repo.has_pages || repo.private || repo.fork || repo.owner.login !== owner) continue;
    if ([owner, `${owner}.github.io`].includes(repo.name) || overrides[repo.name]?.hidden) continue;
    queue.push(repo);
  }
  if (repos.length < 100) break;
}
if (!queue.length) throw Error('No public Pages repositories found; refusing to publish an empty library.');

async function capture(browser, url, output, selector) {
  const page = await browser.newPage({
    viewport: { width: 1152, height: 690 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    deviceScaleFactor: selector ? 2 : 1,
    locale: 'en-AU', timezoneId: 'Australia/Melbourne',
  });
  try {
    // Keep the preview independent of analytics, embeds and third-party content.
    await page.route('**/*', route =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const response = await page.goto(url, { waitUntil: 'load', timeout: 20000 });
    if (!response?.ok()) throw Error(`Navigation returned ${response?.status()}`);
    const focus = selector || new URL(url).hash;
    if (focus) {
      const target = page.locator(focus);
      await target.scrollIntoViewIfNeeded({ timeout: 10000 });
      await target.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    }
    // Stylesheets and client-rendered guides can request their artwork after load.
    // Keep capturing sites with long-lived requests, but give the first view time to settle.
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(error => {
      if (error.name !== 'TimeoutError') throw error;
    });
    await page.evaluate(() => document.fonts.ready);
    const view = selector ? page.locator(selector) : page;
    const png = await view.screenshot({ animations: 'disabled', timeout: 10000 });
    await sharp(png).resize(800, 479, { position: 'top' }).webp({ quality: 86 }).toFile(output);
  } finally {
    await page.close();
  }
}

/** @type {ReturnType<typeof chromium.launch> | undefined} */
let browser;
async function inspect({ name, pushed_at, description, language, topics }) {
  const config = overrides[name] ?? {};
  const url = `${origin}/${name}/${config.path ?? ''}`;
  const file = `public/previews/${name}.webp`;
  const site = { pushed: pushed_at, live: false };
  if (!config.description) {
    const text = description?.trim() || `Explore ${name} on GitHub Pages.`;
    // Prefer a complete sentence on new cards while they await editorial copy.
    site.description = text.length <= 125 ? text
      : text.match(/^.{1,124}[.!?](?=\s)/u)?.[0] ?? `${text.slice(0, 124).replace(/\s+\S*$/, '')}…`;
  }
  if (!config.tags) site.tags = topics.length ? topics.slice(0, 2) : [language || 'Web'];
  try {
    const response = await get(url);
    if (!response.ok && ![404, 410].includes(response.status)) throw Error(`HTTP ${response.status}`);
    site.live = response.ok;
    await response.body?.cancel();
  } catch (error) {
    console.warn(`${name}: ${error.message}; keeping previous availability.`);
    site.live = previous[name]?.live ?? false;
  }
  sites[name] = site;
  if (!site.live || (!refresh.has(name) && previous[name]?.pushed === pushed_at && existsSync(file))) return;
  browser ??= chromium.launch({ channel: process.env.CHROME_CHANNEL });
  try {
    const preview = config.previewPath ? `${origin}/${name}/${config.previewPath}` : url;
    await capture(await browser, preview, file, config.previewSelector);
  } catch (error) {
    console.warn(`${name}: screenshot unavailable: ${error.message}`);
  }
}

async function worker() {
  while (queue.length) await inspect(queue.shift());
}
try {
  await Promise.all(Array.from({ length: 4 }, worker));
} finally {
  await browser?.then(instance => instance.close());
}
const live = Object.values(sites).filter(site => site.live).length;
if (!live) throw Error('All projects unreachable; refusing to replace the live catalog.');
const sorted = Object.fromEntries(Object.keys(sites).sort().map(name => [name, sites[name]]));
writeFileSync(snapshot, JSON.stringify(sorted, null, 2) + '\n');
console.log(`${live} live sites, ${Object.keys(sites).length - live} repository links.`);
