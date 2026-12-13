import type { Book } from './jacket';

export type Page = 'overview' | 'notes';
export const singlePage = matchMedia('(max-width: 760px)');
const get = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const template = (book: Book) => book.el.querySelector<HTMLTemplateElement>('.book-pages')!.content;
export const hasNotes = (book: Book) => !!template(book).querySelector('[data-page="notes"]');

// A turning sheet has two printed faces. The other two pages stay flat on the desk.
// Animate copies only, keeping the final, selectable HTML in the document throughout.
function turnSheet(leaves: HTMLElement, from: HTMLElement, to: HTMLElement, forward: boolean) {
  const sheet = document.createElement('div');
  sheet.className = 'turning-sheet';
  for (const layer of [from, sheet]) {
    layer.inert = true;
    layer.setAttribute('aria-hidden', 'true');
  }
  const single = singlePage.matches;
  if (single) {
    sheet.append((forward ? from : to).cloneNode(true));
    if (!forward) leaves.append(from);
  } else {
    const recto = (forward ? from : to).lastElementChild!;
    const verso = (forward ? to : from).firstElementChild!;
    sheet.append(recto.cloneNode(true), verso.cloneNode(true));
    (forward ? recto : verso).remove();
    leaves.append(from);
  }
  leaves.append(sheet);
  const motion = sheet.animate([
    { transform: 'rotateY(0deg)' },
    { transform: `rotateY(${single ? -108 : -180}deg)` },
  ], {
    duration: single ? 425 : 660, easing: 'cubic-bezier(.42,.08,.18,1)',
    direction: forward ? 'normal' : 'reverse', fill: 'both',
  });
  motion.onfinish = () => { sheet.remove(); from.remove(); };
}

export function createFolio(onTurn: (direction: number) => void) {
  const leaves = get('.leaves');
  const ribbon = get<HTMLButtonElement>('#ribbon');
  const message = get('.book-message');
  const contents = get<HTMLDialogElement>('#contents');
  const volumes = get('.volumes');
  let current: HTMLElement | undefined;
  let timer = 0;

  function announce(text: string) {
    clearTimeout(timer);
    message.textContent = text;
    timer = window.setTimeout(() => { message.textContent = ''; }, 2300);
  }

  function syncBookmark(book: Book) {
    const saved = book.el.querySelector('.save')!.getAttribute('aria-pressed') === 'true';
    ribbon.setAttribute('aria-pressed', String(saved));
    ribbon.title = saved ? 'Remove from saved' : 'Save project';
    ribbon.setAttribute('aria-label', ribbon.title);
    return saved;
  }

  function present(book: Book, page: Page, direction: number) {
    const next = template(book).querySelector(`[data-page="${page}"]`)!.cloneNode(true) as HTMLElement;
    const enlarge = next.querySelector<HTMLButtonElement>('.enlarge');
    if (enlarge) enlarge.onclick = () => book.preview.click();
    const from = current;
    current = next;
    leaves.replaceChildren(next);
    if (from && direction) turnSheet(leaves, from, next, direction > 0);
    get('#page-overview').setAttribute('aria-pressed', String(page === 'overview'));
    get('#page-notes').setAttribute('aria-pressed', String(page === 'notes'));
    get('#page-notes').hidden = !hasNotes(book);
    syncBookmark(book);
    ribbon.onclick = () => {
      book.el.querySelector<HTMLButtonElement>('.save')!.click();
      if (current === next) announce(syncBookmark(book) ? 'Project saved' : 'Removed from saved');
    };
  }

  // Only the current selection belongs in the index. Thumbnails are requested on demand.
  function index(books: Book[], active: Book, select: (book: Book) => void) {
    const entries = books.map((book, i) => {
      const entry = document.createElement('button');
      const title = document.createElement('span');
      const topic = document.createElement('small');
      const image = book.el.querySelector('img');
      entry.type = 'button';
      entry.textContent = String(i + 1).padStart(2, '0');
      if (image) {
        const thumb = image.cloneNode() as HTMLImageElement;
        thumb.sizes = '90px';
        thumb.loading = 'lazy';
        entry.append(thumb);
      }
      title.textContent = book.title;
      topic.textContent = book.el.dataset.topic!;
      title.append(topic);
      entry.append(title);
      if (book === active) entry.setAttribute('aria-current', 'true');
      entry.onclick = () => { contents.close(); select(book); };
      return entry;
    });
    volumes.replaceChildren(...entries);
    contents.showModal();
    const selected = entries[books.indexOf(active)];
    selected.focus({ preventScroll: true });
    selected.scrollIntoView({ block: 'center' });
  }
  get('#close-contents').onclick = () => contents.close();
  contents.onclick = event => { if (event.target === contents) contents.close(); };
  contents.onclose = () => volumes.replaceChildren();

  // Links also work for visitors who don't have the sender's bookmarks or recent history.
  async function copy(book: Book, page?: Page) {
    const url = new URL('/', location.origin);
    url.searchParams.set('view', '3d');
    url.searchParams.set('book', book.id);
    if (page) url.searchParams.set('page', page);
    try {
      await navigator.clipboard.writeText(url.href);
      announce('Book link copied');
    } catch { announce(url.href); }
  }

  let start: PointerEvent | undefined;
  leaves.onpointerdown = event => {
    if (event.isPrimary && event.pointerType !== 'mouse') start = event;
  };
  leaves.onpointercancel = () => { start = undefined; };
  leaves.onpointerup = event => {
    if (start?.pointerId !== event.pointerId) return;
    const x = event.clientX - start.clientX;
    const y = event.clientY - start.clientY;
    start = undefined;
    if (Math.abs(x) > Math.max(48, Math.abs(y) * 1.5)) onTurn(x < 0 ? 1 : -1);
  };

  function clear() {
    current = undefined;
    leaves.replaceChildren();
    message.textContent = '';
  }
  return { present, index, copy, syncBookmark, clear, contents };
}
