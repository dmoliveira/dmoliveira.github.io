import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import snapshot from './sites.json';

export const base = 'https://dmoliveira.github.io';
export const github = 'https://github.com/dmoliveira';
export const linkedin = 'https://www.linkedin.com/in/dmztheone/';
export const cv = `${base}/my-cv-public/cv/human/`;
export const name = 'Diego Marinho de Oliveira';
export const focusAreas = 'AI agents, generative AI, computer vision, personalised search and recommender systems';

export const categories = {
  'machine-learning': { title: 'Machine learning', collection: 'professional' },
  agents: { title: 'AI & agents', collection: 'professional' },
  'computer-vision': { title: 'Computer vision', collection: 'professional' },
  tools: { title: 'Developer tools', collection: 'professional' },
  research: { title: 'Research & guides', collection: 'professional' },
  games: { title: 'Games', collection: 'experiments' },
  learning: { title: 'Learning', collection: 'experiments' },
  personal: { title: 'Personal', collection: 'experiments' },
  other: { title: 'Other', collection: 'experiments' },
} as const;
type Category = keyof typeof categories;
type Project = {
  title: string; category: Category; description: string; tags: string[];
  headline: string; summary: string; question: string; answer: string; artwork: string;
  cover: string; focus: number; path: string; hidden: boolean; featured: boolean;
};
type Site = { live: boolean; pushed: string; description?: string; tags?: string[] };
const sites: Record<string, Site> = snapshot;
const config: Record<string, Partial<Project>> = parse(readFileSync('projects.yml', 'utf8'));
const ordered = new Set([...Object.keys(config), ...Object.keys(sites)]);

export const projects = [...ordered]
  .filter(repo => Object.hasOwn(sites, repo) && !config[repo]?.hidden)
  .map(repo => {
    const site = sites[repo];
    const entry = config[repo] ?? {};
    const category = entry.category ?? 'other';
    if (!Object.hasOwn(categories, category)) throw Error(`${repo}: unknown category ${category}`);
    const source = `${github}/${repo}`;
    const cover = `/covers/${entry.cover ?? repo}.webp`;
    const plate = `/plates/${repo}.webp`;
    const screenshot = `/previews/${repo}.webp`;
    const illustrated = existsSync(`public${cover}`);
    const preview = site.live && existsSync(`public${screenshot}`) ? screenshot : null;
    if (entry.cover && !illustrated) throw Error(`${repo}: missing cover ${cover}`);
    const focus = entry.focus ?? 50;
    if (!Number.isFinite(focus) || focus < 0 || focus > 100) throw Error(`${repo}: focus must be 0–100`);
    const { collection } = categories[category];
    if (entry.featured && collection !== 'professional') {
      throw Error(`${repo}: only professional work can be featured on the profile`);
    }
    if (Boolean(entry.question) !== Boolean(entry.answer)) throw Error(`${repo}: supply both a question and an answer`);
    const description = entry.description ?? site.description ?? `Explore ${repo}.`;
    const title = entry.title ?? repo.replace(/[-_]/g, ' ');
    return {
      repo, category, collection, source, live: site.live, pushed: site.pushed,
      image: illustrated ? cover : preview, preview, illustrated, focus,
      plate: existsSync(`public${plate}`) ? plate : undefined,
      detail: `/projects/${repo}/`,
      url: site.live ? `${base}/${repo}/${entry.path ?? ''}` : source,
      title, headline: entry.headline ?? title,
      alt: illustrated ? entry.artwork ?? '' : `Screenshot of ${title}`,
      description, summary: entry.summary ?? description,
      question: entry.question, answer: entry.answer,
      tags: entry.tags ?? site.tags ?? [],
      featured: Boolean(entry.featured),
    };
  });

export const groups = Object.entries(categories).filter(([key]) => projects.some(p => p.category === key));
export type Card = typeof projects[number];
