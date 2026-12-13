import { createShelf } from './shelf';

const get = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const buttons = (selector: string) => [...document.querySelectorAll<HTMLButtonElement>(selector)];
const root = document.documentElement;
const grid = get('#projects');
const query = get<HTMLInputElement>('#query');
const searchHint = query.placeholder;
const tour = get<HTMLButtonElement>('#tour');
const sort = get<HTMLSelectElement>('#sort');
const scopes = [...document.querySelectorAll<HTMLAnchorElement>('[data-scope]')];
const filters = buttons('[data-filter]');
const layouts = buttons('button[data-view]');
const empty = get('.empty');
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const cards = [...grid.querySelectorAll('article')].map(el => ({
  el, id: el.dataset.id!, title: el.dataset.title!, updated: el.dataset.updated!,
  category: el.dataset.category!, collection: el.dataset.collection!,
  tags: [...el.querySelectorAll('.tag')].map(tag => tag.textContent),
  haystack: normalize(el.dataset.search!), save: el.querySelector<HTMLButtonElement>('.save')!,
  link: el.querySelector<HTMLAnchorElement>('.primary')!,
  detail: el.querySelector<HTMLAnchorElement>('.detail')!,
  preview: el.querySelector<HTMLButtonElement>('.preview')!,
}));
type Project = typeof cards[number];
const dialog = get<HTMLDialogElement>('#preview');
const reader = get<HTMLDialogElement>('#reader');
const shelf = createShelf<Project>(remember);
let selected: Project | undefined;
let visible: Project[] = [];

function readIds(key: string): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(`library:${key}`) ?? '[]');
    return cards.map(c => c.id).filter(id => Array.isArray(ids) && ids.includes(id))
      .sort((a, b) => ids.indexOf(a) - ids.indexOf(b));
  } catch { return []; }
}
function store(key: string, value: string) {
  try { localStorage.setItem(`library:${key}`, value); } catch { /* Session-only preferences. */ }
}
const saved = new Set(readIds('saved'));
let recent = readIds('opened');
let scope = 'professional';
let category = '';
let tag = '';
let globalSearch = false;

function setLayout(layout: string) {
  root.dataset.view = layout;
  layouts.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === layout)));
}
setLayout(root.dataset.view === 'list' ? 'list' : 'grid');
layouts.forEach(b => b.onclick = () => {
  setLayout(b.dataset.view!);
  store('view', root.dataset.view!);
});
const descriptions: Record<string, string> = {
  professional: 'AI systems, developer tools and applied research.',
  experiments: 'Browser games, learning tools and personal projects.',
  all: 'Professional work and experiments in one place.',
  saved: 'Your bookmarks, saved in this browser.',
};
function render() {
  get('#subtitle').textContent = descriptions[scope];
  for (const tab of scopes) {
    tab.setAttribute('aria-current', tab.dataset.scope === scope ? 'page' : 'false');
    if (tab.dataset.scope === 'saved') tab.querySelector('small')!.textContent = String(saved.size);
  }
  for (const chip of filters) {
    const { parent, filter } = chip.dataset;
    chip.hidden = !!filter && (scope === 'saved'
      ? !cards.some(c => saved.has(c.id) && c.category === filter) && category !== filter
      : scope !== 'all' && parent !== scope);
    chip.setAttribute('aria-pressed', String(filter === category));
  }
  query.placeholder = category || tag || scope === 'experiments' || scope === 'saved' ? 'Search this selection…' : searchHint;
  query.setAttribute('aria-label', query.placeholder.slice(0, -1));
  get('#clear').hidden = !query.value;
  get('kbd').hidden = !!query.value;
  get('#sort-label').textContent = sort.selectedOptions[0].text;
  const terms = normalize(query.value).trim().split(/\s+/);
  const ordered = [...cards];
  if (sort.value === 'name') ordered.sort((a,b) => a.title.localeCompare(b.title));
  if (sort.value === 'updated') ordered.sort((a,b) => b.updated.localeCompare(a.updated));
  if (sort.value === 'opened') {
    const rank = (id: string) => recent.includes(id) ? recent.indexOf(id) : Infinity;
    ordered.sort((a,b) => rank(a.id) - rank(b.id));
  }
  visible = [];
  ordered.forEach((card, index) => {
    const { el, id, save } = card;
    const matches = scope === 'all' || scope === card.collection || (scope === 'saved' && saved.has(id));
    el.hidden = !matches || (!!category && category !== card.category)
      || (!!tag && !card.tags.includes(tag)) || !terms.every(t => card.haystack.includes(t));
    if (!el.hidden) visible.push(card);
    save.setAttribute('aria-pressed', String(saved.has(id)));
    save.title = saved.has(id) ? 'Remove from saved' : 'Save project';
    save.setAttribute('aria-label', saved.has(id) ? `Remove ${card.title} from saved` : `Save ${card.title}`);
    // Keep document and keyboard order in sync with the visible order.
    if (grid.children[index] !== el) grid.insertBefore(el, grid.children[index]);
  });
  const filtering = Boolean(category || query.value || tag);
  const count = visible.length;
  tour.disabled = count === 0;
  shelf.update(visible);
  const result = get('#result');
  result.textContent = `${count} project${count === 1 ? '' : 's'}${tag ? ` tagged “${tag}”` : ''}`;
  get('#reset').hidden = !filtering;
  empty.hidden = count !== 0;
  const noBookmarks = scope === 'saved' && saved.size === 0;
  get('.empty h2').textContent = noBookmarks ? 'No saved projects yet' : 'No matching projects';
  get('.empty p').textContent = noBookmarks ? 'Use the bookmark on a project to save it here.' : 'Try a different search or clear the filters.';
}

function update(push = false) {
  const params = new URLSearchParams();
  if (scope !== 'professional') params.set('collection', scope);
  if (category) params.set('category', category);
  if (tag) params.set('tag', tag);
  if (query.value) params.set('q', query.value);
  if (sort.value !== 'featured') params.set('sort', sort.value);
  shelf.writeView(params);
  const path = params.size ? `/?${params}` : '/';
  history[push ? 'pushState' : 'replaceState'](null, '', path);
  render();
}
function fromURL() {
  const params = new URLSearchParams(location.search);
  const chip = filters.find(b => b.dataset.filter === params.get('category'));
  const tab = scopes.find(a => a.dataset.scope === params.get('collection'));
  const project = cards.find(c => c.id === params.get('project'));
  const in3D = params.get('view') === '3d';
  const book = in3D ? cards.find(c => c.id === params.get('book')) : undefined;
  category = chip?.dataset.filter ?? '';
  tag = params.get('tag') ?? '';
  query.value = params.get('q') ?? '';
  scope = tab?.dataset.scope ?? chip?.dataset.parent ?? (query.value || tag ? 'all' : book?.collection ?? project?.collection ?? 'professional');
  if (category && !['all', 'saved', chip?.dataset.parent].includes(scope)) category = '';
  sort.value = params.get('sort') ?? 'featured';
  if (!sort.value) sort.value = 'featured';
  globalSearch = false;
  render();
  if (in3D) shelf.show(book?.id, params.get('page'));
  else if (reader.open) reader.close();
  if (project && !project.el.hidden) showPreview(project, false);
  else if (dialog.open) dialog.close();
}
window.addEventListener('popstate', fromURL);
scopes.forEach(tab => tab.onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  scope = tab.dataset.scope!;
  category = '';
  tag = '';
  get('#categories').scrollLeft = 0;
  query.value = '';
  globalSearch = false;
  update(true);
});
filters.forEach(chip => chip.onclick = () => {
  category = category === chip.dataset.filter ? '' : chip.dataset.filter!;
  globalSearch = false;
  update(true);
});
function search() {
  if (query.value && scope === 'professional' && !category) {
    globalSearch = true;
    scope = 'all';
  } else if (!query.value && globalSearch) {
    scope = 'professional';
    globalSearch = false;
  }
  update();
}
query.oninput = search;
query.onkeydown = event => {
  if (event.key === 'Enter' && !event.isComposing && visible.length) {
    event.preventDefault();
    showPreview(visible[0]);
  }
};
let previousPick: Project | undefined;
tour.onclick = () => {
  const choices = visible.length > 1 ? visible.filter(card => card !== previousPick) : visible;
  if (!choices.length) return;
  previousPick = choices[Math.floor(Math.random() * choices.length)];
  showPreview(previousPick);
};
get('#clear').onclick = () => { query.value = ''; search(); query.focus(); };
get('#reset').onclick = () => { category = ''; tag = ''; query.value = ''; search(); };
sort.onchange = () => update();
document.addEventListener('keydown', event => {
  if (dialog.open) {
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
    return;
  }
  if (reader.open) return;
  if (event.key === '/' && event.target !== query && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    query.focus();
    query.select();
  }
});

function remember(card: Project) {
  recent = [card.id, ...recent.filter(id => id !== card.id)];
  store('opened', JSON.stringify(recent));
  if (sort.value === 'opened') requestAnimationFrame(render);
}

function toggleSave(card: Project) {
  if (saved.has(card.id)) saved.delete(card.id); else saved.add(card.id);
  store('saved', JSON.stringify([...saved]));
  render();
}

function showPreview(card: Project, writeURL = true) {
  selected = card;
  const { el, link, title, save } = card;
  get('#position').textContent = `${visible.indexOf(card)+1} / ${visible.length}`;
  for (const button of buttons('#previous, #next')) button.disabled = visible.length < 2;
  const image = new Image();
  const picture = el.dataset.preview || el.querySelector('img')?.src;
  const frame = get('#preview-image');
  frame.hidden = !picture;
  if (picture) {
    image.alt = el.dataset.preview ? `Screenshot of ${title}` : '';
    image.src = picture;
    frame.replaceChildren(image);
  }
  get('#preview-title').textContent = title;
  get('#preview-description').textContent = el.querySelector('p')!.textContent;
  const date = new Date(card.updated).toLocaleDateString('en-AU', { day:'numeric', month:'short', year:'numeric' });
  get('#preview-topic').textContent = `${el.dataset.topic}  ·  Updated ${date}`;
  get<HTMLAnchorElement>('#open-project').href = link.href;
  get('#open-project span').textContent = el.dataset.live === 'yes' ? 'Open project' : 'Open repository';
  get<HTMLAnchorElement>('#preview-detail').href = card.detail.href;
  const source = el.querySelector<HTMLAnchorElement>('.source');
  const secondary = get<HTMLAnchorElement>('#open-source');
  secondary.hidden = !source;
  if (source) {
    secondary.href = source.href;
    secondary.textContent = card.id === 'my-cv-public' ? 'Full CV' : 'Source code';
  }
  const bookmark = get('#save-preview');
  bookmark.title = save.title;
  bookmark.setAttribute('aria-label', save.title);
  bookmark.setAttribute('aria-pressed', String(saved.has(card.id)));
  get('#copy-status').textContent = '';
  if (!dialog.open) dialog.showModal();
  if (writeURL) {
    const url = new URL(location.href);
    url.searchParams.set('project', card.id);
    history.replaceState(null, '', url);
  }
}

function step(direction: number) {
  if (selected && visible.length > 1) {
    const index = (visible.indexOf(selected) + direction + visible.length) % visible.length;
    showPreview(visible[index]);
  }
}
get('#previous').onclick = () => step(-1);
get('#next').onclick = () => step(1);
get('#close').onclick = () => dialog.close();
get('#open-project').onclick = () => { if (selected) remember(selected); };
get('#save-preview').onclick = () => {
  if (!selected) return;
  toggleSave(selected);
  if (selected.el.hidden) dialog.close();
  else showPreview(selected, false);
};
get('#copy-link').onclick = async () => {
  if (!selected) return;
  const link = selected.detail.href;
  const status = get('#copy-status');
  try {
    await navigator.clipboard.writeText(link);
    status.textContent = 'Project link copied';
  } catch {
    status.textContent = link;
  }
};
dialog.onclick = event => {
  if (event.target === dialog) dialog.close();
};
dialog.onclose = () => {
  const removed = selected?.el.hidden;
  selected = undefined;
  update();
  if (removed) get('[data-scope="saved"]').focus();
};
for (const card of cards) {
  card.el.querySelector<HTMLButtonElement>('.read-book')!.onclick = () => shelf.show(card.id, 'overview');
  card.save.onclick = () => {
    toggleSave(card);
    if (card.el.hidden) get('[data-scope="saved"]').focus();
  };
  card.preview.onclick = () => showPreview(card);
  card.link.addEventListener('click', () => remember(card));
}
fromURL();
