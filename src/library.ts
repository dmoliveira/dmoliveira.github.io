const get = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const buttons = (selector: string) => [...document.querySelectorAll<HTMLButtonElement>(selector)];
const root = document.documentElement;
const grid = get('#projects');
const query = get<HTMLInputElement>('#query');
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
  haystack: normalize(el.dataset.search!), save: el.querySelector('button')!,
}));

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
get('#theme').onclick = () => {
  root.dataset.theme = getComputedStyle(root).colorScheme === 'dark' ? 'light' : 'dark';
  store('theme', root.dataset.theme);
};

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
  query.placeholder = category || tag || scope === 'experiments' || scope === 'saved' ? 'Search this selection…' : 'Search all projects…';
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
  let count = 0;
  ordered.forEach((card, index) => {
    const { el, id, save } = card;
    const matches = scope === 'all' || scope === card.collection || (scope === 'saved' && saved.has(id));
    el.hidden = !matches || (!!category && category !== card.category)
      || (!!tag && !card.tags.includes(tag)) || !terms.every(t => card.haystack.includes(t));
    if (!el.hidden) count++;
    save.setAttribute('aria-pressed', String(saved.has(id)));
    save.title = saved.has(id) ? 'Remove from saved' : 'Save project';
    save.setAttribute('aria-label', saved.has(id) ? `Remove ${card.title} from saved` : `Save ${card.title}`);
    // Keep document and keyboard order in sync with the visible order.
    if (grid.children[index] !== el) grid.insertBefore(el, grid.children[index]);
  });
  const filtering = Boolean(category || query.value || tag);
  const result = get('#result');
  result.textContent = `${count} project${count === 1 ? '' : 's'}${tag ? ` tagged “${tag}”` : ''}`;
  result.classList.toggle('sr', !filtering);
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
  const path = params.size ? `/?${params}` : '/';
  history[push ? 'pushState' : 'replaceState'](null, '', path);
  render();
}
function fromURL() {
  const params = new URLSearchParams(location.search);
  const chip = filters.find(b => b.dataset.filter === params.get('category'));
  const tab = scopes.find(a => a.dataset.scope === params.get('collection'));
  category = chip?.dataset.filter ?? '';
  tag = params.get('tag') ?? '';
  query.value = params.get('q') ?? '';
  scope = tab?.dataset.scope ?? chip?.dataset.parent ?? (query.value || tag ? 'all' : 'professional');
  if (category && !['all', 'saved', chip?.dataset.parent].includes(scope)) category = '';
  sort.value = params.get('sort') ?? 'featured';
  if (!sort.value) sort.value = 'featured';
  globalSearch = false;
  render();
}
window.addEventListener('popstate', fromURL);
scopes.forEach(tab => tab.onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  scope = tab.dataset.scope!;
  category = '';
  tag = '';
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
get('#clear').onclick = () => { query.value = ''; search(); query.focus(); };
get('#reset').onclick = () => { category = ''; tag = ''; query.value = ''; search(); };
sort.onchange = () => update();
document.addEventListener('keydown', event => {
  if (event.key === '/' && event.target !== query && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    query.focus();
    query.select();
  }
});
for (const card of cards) {
  card.save.onclick = () => {
    if (saved.has(card.id)) saved.delete(card.id); else saved.add(card.id);
    store('saved', JSON.stringify([...saved]));
    render();
    if (card.el.hidden) get('[data-scope="saved"]').focus();
  };
  card.el.querySelector('a.primary')!.addEventListener('click', () => {
    recent = [card.id, ...recent.filter(id => id !== card.id)];
    store('opened', JSON.stringify(recent));
    if (sort.value === 'opened') requestAnimationFrame(render);
  });
}
fromURL();
